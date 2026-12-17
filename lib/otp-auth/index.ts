import crypto from "crypto"
import { ObjectId, type Db } from "mongodb"
import { getDatabase } from "@/lib/mongodb"
import { isIndianE164 } from "@/lib/phone"
import { airtelProvider } from "./providers/airtel"
import { twilioProvider } from "./providers/twilio"
import { twoFactorProvider } from "./providers/two-factor"
import { OtpProviderError, type OtpProvider } from "./providers/types"

export { OtpProviderError }

export type OtpPurpose = "login" | "register"

export const OTP_TTL_MS = 5 * 60 * 1000
export const RESEND_COOLDOWN_MS = 45 * 1000
export const MAX_VERIFY_ATTEMPTS = 5
const PHONE_SENDS_PER_HOUR = 5
const IP_SENDS_PER_HOUR = 20
const IP_VERIFIES_PER_HOUR = 60

const CHALLENGES = "otp_challenges"
const RATE_LIMITS = "otp_rate_limits"

type ChallengeStatus = "pending" | "consumed" | "superseded" | "locked" | "failed"

interface ChallengeDoc {
  _id: ObjectId
  phone_e164: string
  purpose: OtpPurpose
  provider: OtpProvider["name"]
  code_hash: string | null
  provider_ref: string | null
  /** False for login challenges on unknown numbers: nothing is sent and verification always fails. */
  deliverable: boolean
  attempts: number
  status: ChallengeStatus
  created_at: Date
  expires_at: Date
  consumed_at?: Date
}

export class OtpError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly retryAfterMs?: number,
  ) {
    super(message)
  }
}

export function getOtpProvider(): OtpProvider {
  const selected = (process.env.OTP_PROVIDER || "").trim().toLowerCase().replace(/[\s_-]/g, "")
  if (selected === "twilio") return twilioProvider
  if (selected === "2factor" || selected === "twofactor") return twoFactorProvider
  if (selected === "airtel" || selected === "airteliq") return airtelProvider
  throw new OtpProviderError("OTP_PROVIDER must be one of: airtel, twilio, 2factor.", "config")
}

function hashSecret(): string {
  const secret = process.env.OTP_SECRET || process.env.AUTH_SECRET
  if (!secret) throw new OtpProviderError("OTP_SECRET is not configured.", "config")
  return secret
}

function hashCode(challengeId: ObjectId, code: string): string {
  return crypto.createHmac("sha256", hashSecret()).update(`${challengeId.toHexString()}:${code}`).digest("hex")
}

export function hashIdentifier(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex").slice(0, 32)
}

let indexesReady: Promise<void> | null = null

export function ensureOtpIndexes(db: Db): Promise<void> {
  indexesReady ??= (async () => {
    await Promise.all([
      db.collection(CHALLENGES).createIndex({ expires_at: 1 }, { expireAfterSeconds: 24 * 60 * 60 }),
      db.collection(CHALLENGES).createIndex({ phone_e164: 1, purpose: 1, created_at: -1 }),
      db.collection(RATE_LIMITS).createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
    ])
    try {
      await db.collection("users").createIndex(
        { phone_e164: 1 },
        { unique: true, partialFilterExpression: { phone_e164: { $type: "string" } }, name: "phone_e164_unique" },
      )
    } catch (error) {
      console.error("[otp-auth] Could not create unique phone_e164 index:", error instanceof Error ? error.message : error)
    }
  })().catch((error) => {
    indexesReady = null
    throw error
  })
  return indexesReady
}

async function consumeRateLimit(db: Db, scope: string, key: string, limit: number, windowMs: number) {
  const bucket = Math.floor(Date.now() / windowMs)
  const id = `${scope}:${key}:${bucket}`
  const doc = await db.collection<{ _id: string; count: number; expires_at: Date }>(RATE_LIMITS).findOneAndUpdate(
    { _id: id },
    { $inc: { count: 1 }, $setOnInsert: { expires_at: new Date((bucket + 1) * windowMs) } },
    { upsert: true, returnDocument: "after" },
  )
  if ((doc?.count ?? 0) > limit) {
    throw new OtpError("Too many requests. Please try again later.", 429, (bucket + 1) * windowMs - Date.now())
  }
}

export async function startOtpChallenge(input: {
  phoneE164: string
  purpose: OtpPurpose
  ip: string
  deliver: boolean
}): Promise<{ challengeId: string; expiresAt: Date; resendAfterMs: number }> {
  const provider = getOtpProvider()
  provider.assertConfigured()
  if (!provider.managesCode) hashSecret()
  if (!provider.supportsInternational && !isIndianE164(input.phoneE164)) {
    throw new OtpError("OTP is currently available for Indian (+91) mobile numbers only.", 400)
  }

  const db = await getDatabase()
  await ensureOtpIndexes(db)
  const challenges = db.collection<ChallengeDoc>(CHALLENGES)

  const latest = await challenges.findOne(
    { phone_e164: input.phoneE164, purpose: input.purpose },
    { sort: { created_at: -1 }, projection: { created_at: 1 } },
  )
  const sinceLast = latest ? Date.now() - latest.created_at.getTime() : Infinity
  if (sinceLast < RESEND_COOLDOWN_MS) {
    throw new OtpError("Please wait before requesting another code.", 429, RESEND_COOLDOWN_MS - sinceLast)
  }

  await consumeRateLimit(db, "send-ip", hashIdentifier(input.ip), IP_SENDS_PER_HOUR, 60 * 60 * 1000)
  await consumeRateLimit(db, "send-phone", hashIdentifier(input.phoneE164), PHONE_SENDS_PER_HOUR, 60 * 60 * 1000)

  await challenges.updateMany(
    { phone_e164: input.phoneE164, purpose: input.purpose, status: "pending" },
    { $set: { status: "superseded" } },
  )

  const _id = new ObjectId()
  const now = new Date()
  const code = provider.managesCode ? undefined : String(crypto.randomInt(0, 1_000_000)).padStart(6, "0")
  const doc: ChallengeDoc = {
    _id,
    phone_e164: input.phoneE164,
    purpose: input.purpose,
    provider: provider.name,
    code_hash: code ? hashCode(_id, code) : null,
    provider_ref: null,
    deliverable: input.deliver,
    attempts: 0,
    status: "pending",
    created_at: now,
    expires_at: new Date(now.getTime() + OTP_TTL_MS),
  }
  await challenges.insertOne(doc)

  if (input.deliver) {
    try {
      const { providerRef } = await provider.send({ phoneE164: input.phoneE164, code })
      if (providerRef) await challenges.updateOne({ _id }, { $set: { provider_ref: providerRef } })
    } catch (error) {
      await challenges.updateOne({ _id }, { $set: { status: "failed" } })
      throw error
    }
  }

  return { challengeId: _id.toHexString(), expiresAt: doc.expires_at, resendAfterMs: RESEND_COOLDOWN_MS }
}

/**
 * Verifies and atomically consumes a challenge. Returns the bound phone number
 * on success; throws OtpError with a generic message otherwise.
 */
export async function consumeOtpChallenge(input: {
  challengeId: unknown
  phoneE164: string
  purpose: OtpPurpose
  code: unknown
  ip: string
}): Promise<string> {
  const invalid = new OtpError("Invalid or expired code. Please try again or request a new one.", 400)
  if (typeof input.challengeId !== "string" || !ObjectId.isValid(input.challengeId)) throw invalid
  if (typeof input.code !== "string" || !/^\d{6}$/.test(input.code)) throw invalid

  const db = await getDatabase()
  await ensureOtpIndexes(db)
  await consumeRateLimit(db, "verify-ip", hashIdentifier(input.ip), IP_VERIFIES_PER_HOUR, 60 * 60 * 1000)

  const challenges = db.collection<ChallengeDoc>(CHALLENGES)
  const _id = new ObjectId(input.challengeId)

  const challenge = await challenges.findOneAndUpdate(
    {
      _id,
      phone_e164: input.phoneE164,
      purpose: input.purpose,
      status: "pending",
      expires_at: { $gt: new Date() },
      attempts: { $lt: MAX_VERIFY_ATTEMPTS },
    },
    { $inc: { attempts: 1 } },
    { returnDocument: "after" },
  )
  if (!challenge) throw invalid

  let matches = false
  if (challenge.deliverable) {
    if (challenge.code_hash) {
      const expected = Buffer.from(challenge.code_hash, "hex")
      const actual = Buffer.from(hashCode(_id, input.code), "hex")
      matches = expected.length === actual.length && crypto.timingSafeEqual(expected, actual)
    } else if (challenge.provider === "twilio" && twilioProvider.check) {
      matches = await twilioProvider.check({ phoneE164: challenge.phone_e164, code: input.code })
    }
  }

  if (!matches) {
    if (challenge.attempts >= MAX_VERIFY_ATTEMPTS) {
      await challenges.updateOne({ _id, status: "pending" }, { $set: { status: "locked" } })
    }
    throw invalid
  }

  const consumed = await challenges.updateOne(
    { _id, status: "pending" },
    { $set: { status: "consumed", consumed_at: new Date() } },
  )
  if (consumed.modifiedCount !== 1) throw invalid

  return challenge.phone_e164
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
  return forwarded || request.headers.get("x-real-ip") || "unknown"
}

export function otpErrorResponse(error: unknown) {
  if (error instanceof OtpError) {
    return Response.json(
      { error: error.message, retryAfterMs: error.retryAfterMs ?? null },
      {
        status: error.status,
        headers: error.retryAfterMs ? { "Retry-After": String(Math.ceil(error.retryAfterMs / 1000)) } : undefined,
      },
    )
  }
  if (error instanceof OtpProviderError) {
    console.error(`[otp-auth] provider ${error.kind} error:`, error.message)
    return Response.json(
      {
        error:
          error.kind === "config"
            ? "Phone verification is temporarily unavailable. Please try again later or sign in another way."
            : "We could not send the code right now. Please try again shortly.",
      },
      { status: error.kind === "config" ? 503 : 502 },
    )
  }
  console.error("[otp-auth] unexpected error:", error instanceof Error ? error.message : error)
  return Response.json({ error: "Something went wrong. Please try again." }, { status: 500 })
}
