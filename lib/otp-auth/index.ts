import crypto from "crypto"
import { ObjectId, type Db } from "mongodb"
import { getDatabase } from "@/lib/mongodb"
import { isIndianE164 } from "@/lib/phone"
import { OtpError, otpError, otpErrorResponse } from "./errors"
import { logOtpEvent, newCorrelationId } from "./log"
import { airtelProvider } from "./providers/airtel"
import { twilioProvider } from "./providers/twilio"
import { twoFactorProvider } from "./providers/two-factor"
import { OtpProviderError, providerError, type OtpDeliveryState, type OtpProvider } from "./providers/types"

export { OtpError, otpErrorResponse, OtpProviderError }
export { newCorrelationId }
export type { OtpDeliveryState }

export type OtpPurpose = "login" | "register"

export const OTP_TTL_MS = 5 * 60 * 1000
export const RESEND_COOLDOWN_MS = 45 * 1000
export const MAX_VERIFY_ATTEMPTS = 5
const PHONE_SENDS_PER_HOUR = 5
const IP_SENDS_PER_HOUR = 20
const IP_VERIFIES_PER_HOUR = 60

export const OTP_CHALLENGES = "otp_challenges"
export const OTP_RATE_LIMITS = "otp_rate_limits"

type ChallengeStatus = "pending" | "consumed" | "superseded" | "locked" | "failed"

export interface ChallengeDoc {
  _id: ObjectId
  phone_e164: string
  purpose: OtpPurpose
  provider: OtpProvider["name"]
  code_hash: string | null
  provider_ref: string | null
  /** False for login challenges on unknown/ineligible numbers: nothing is sent and verification always fails. */
  deliverable: boolean
  attempts: number
  status: ChallengeStatus
  delivery_state: OtpDeliveryState
  correlation_id?: string
  error_category?: string
  provider_http_status?: number
  provider_code?: string
  send_duration_ms?: number
  created_at: Date
  expires_at: Date
  consumed_at?: Date
}

export function getOtpProvider(): OtpProvider {
  const selected = (process.env.OTP_PROVIDER || "").trim().toLowerCase().replace(/[\s_-]/g, "")
  if (selected === "twilio") return twilioProvider
  if (selected === "2factor" || selected === "twofactor") return twoFactorProvider
  if (selected === "airtel" || selected === "airteliq") return airtelProvider
  throw providerError("configuration", "OTP_PROVIDER must be one of: airtel, twilio, 2factor.")
}

function hashSecret(): string {
  const secret = process.env.OTP_SECRET || process.env.AUTH_SECRET
  if (!secret) throw providerError("configuration", "OTP_SECRET is not configured.")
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
      db.collection(OTP_CHALLENGES).createIndex({ expires_at: 1 }, { expireAfterSeconds: 24 * 60 * 60 }),
      db.collection(OTP_CHALLENGES).createIndex({ phone_e164: 1, purpose: 1, created_at: -1 }),
      db.collection(OTP_CHALLENGES).createIndex({ provider: 1, provider_ref: 1 }, { sparse: true }),
      db.collection(OTP_RATE_LIMITS).createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
    ])
    try {
      await db.collection("users").createIndex(
        { phone_e164: 1 },
        { unique: true, partialFilterExpression: { phone_e164: { $type: "string" } }, name: "phone_e164_unique" },
      )
    } catch (error) {
      logOtpEvent({
        event: "otp.index_failed",
        level: "error",
        detail: `Could not create unique phone_e164 index: ${error instanceof Error ? error.message : "unknown"}`,
      })
    }
  })().catch((error) => {
    indexesReady = null
    throw error
  })
  return indexesReady
}

/** Test hook: lets a fresh in-memory database build its indexes again. */
export function resetOtpIndexCacheForTests() {
  indexesReady = null
}

async function consumeRateLimit(db: Db, scope: string, key: string, limit: number, windowMs: number) {
  const bucket = Math.floor(Date.now() / windowMs)
  const id = `${scope}:${key}:${bucket}`
  const doc = await db.collection<{ _id: string; count: number; expires_at: Date }>(OTP_RATE_LIMITS).findOneAndUpdate(
    { _id: id },
    { $inc: { count: 1 }, $setOnInsert: { expires_at: new Date((bucket + 1) * windowMs) } },
    { upsert: true, returnDocument: "after" },
  )
  if ((doc?.count ?? 0) > limit) {
    throw otpError("OTP_RATE_LIMITED", 429, { retryAfterMs: (bucket + 1) * windowMs - Date.now() })
  }
}

type CooldownDoc = { _id: string; available_at: Date; expires_at: Date }

/**
 * Atomically claims the resend cooldown for a phone+purpose. Two concurrent
 * requests cannot both pass: the loser hits the duplicate _id and is rejected.
 */
async function claimCooldown(db: Db, key: string, windowMs: number) {
  const coll = db.collection<CooldownDoc>(OTP_RATE_LIMITS)
  const now = new Date()
  try {
    await coll.updateOne(
      { _id: key, available_at: { $lte: now } },
      {
        $set: {
          available_at: new Date(now.getTime() + windowMs),
          expires_at: new Date(now.getTime() + windowMs + 60_000),
        },
      },
      { upsert: true },
    )
  } catch (error) {
    if ((error as { code?: number } | null)?.code !== 11000) throw error
    const current = await coll.findOne({ _id: key })
    const retryAfterMs = current ? Math.max(current.available_at.getTime() - Date.now(), 1000) : windowMs
    throw otpError("OTP_COOLDOWN", 429, { retryAfterMs })
  }
}

async function releaseCooldown(db: Db, key: string) {
  await db
    .collection<CooldownDoc>(OTP_RATE_LIMITS)
    .updateOne({ _id: key }, { $set: { available_at: new Date(0) } })
    .catch(() => undefined)
}

export interface StartedChallenge {
  challengeId: string
  expiresAt: Date
  resendAfterMs: number
  /** "accepted": provider acknowledged the request. "unknown": it may or may not have arrived. */
  delivery: "accepted" | "unknown" | "not_sent"
}

export async function startOtpChallenge(input: {
  phoneE164: string
  purpose: OtpPurpose
  ip: string
  deliver: boolean
  correlationId?: string
}): Promise<StartedChallenge> {
  const correlationId = input.correlationId ?? newCorrelationId()
  const provider = getOtpProvider()
  provider.assertConfigured()
  if (!provider.managesCode) hashSecret()
  if (!provider.supportsInternational && !isIndianE164(input.phoneE164)) {
    throw otpError("OTP_UNSUPPORTED_COUNTRY", 400)
  }

  const db = await getDatabase()
  await ensureOtpIndexes(db)
  const challenges = db.collection<ChallengeDoc>(OTP_CHALLENGES)

  const cooldownKey = `cooldown:${input.purpose}:${hashIdentifier(input.phoneE164)}`
  await claimCooldown(db, cooldownKey, RESEND_COOLDOWN_MS)

  try {
    await consumeRateLimit(db, "send-ip", hashIdentifier(input.ip), IP_SENDS_PER_HOUR, 60 * 60 * 1000)
    await consumeRateLimit(db, "send-phone", hashIdentifier(input.phoneE164), PHONE_SENDS_PER_HOUR, 60 * 60 * 1000)
  } catch (error) {
    await releaseCooldown(db, cooldownKey)
    throw error
  }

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
    delivery_state: input.deliver ? "REQUEST_PENDING" : "NOT_SENT",
    correlation_id: correlationId,
    created_at: now,
    expires_at: new Date(now.getTime() + OTP_TTL_MS),
  }
  await challenges.insertOne(doc)

  const result = (delivery: StartedChallenge["delivery"]): StartedChallenge => ({
    challengeId: _id.toHexString(),
    expiresAt: doc.expires_at,
    resendAfterMs: RESEND_COOLDOWN_MS,
    delivery,
  })

  if (!input.deliver) {
    logOtpEvent({
      event: "otp.send.skipped",
      correlationId,
      provider: provider.name,
      purpose: input.purpose,
      phoneE164: input.phoneE164,
      deliveryState: "NOT_SENT",
    })
    return result("not_sent")
  }

  const started = Date.now()
  try {
    const sent = await provider.send({ phoneE164: input.phoneE164, code, correlationId })
    const deliveryState = sent.deliveryState ?? "PROVIDER_ACCEPTED"
    await challenges.updateOne(
      { _id },
      {
        $set: {
          delivery_state: deliveryState,
          send_duration_ms: Date.now() - started,
          ...(sent.providerRef ? { provider_ref: sent.providerRef } : {}),
        },
      },
    )
    logOtpEvent({
      event: "otp.send.accepted",
      correlationId,
      provider: provider.name,
      purpose: input.purpose,
      phoneE164: input.phoneE164,
      providerRef: sent.providerRef,
      deliveryState,
      durationMs: Date.now() - started,
    })
    return result(deliveryState === "PROVIDER_ACCEPTED" ? "accepted" : "unknown")
  } catch (error) {
    const providerErr = error instanceof OtpProviderError ? error : null

    if (providerErr?.ambiguous) {
      // The provider may have sent the code. Keep the challenge valid and keep the
      // cooldown so the user is not encouraged to spam new codes.
      await challenges.updateOne(
        { _id },
        {
          $set: {
            delivery_state: "DELIVERY_UNKNOWN",
            error_category: providerErr.category,
            send_duration_ms: Date.now() - started,
            ...(providerErr.httpStatus ? { provider_http_status: providerErr.httpStatus } : {}),
          },
        },
      )
      logOtpEvent({
        event: "otp.send.unknown",
        level: "warn",
        correlationId,
        provider: provider.name,
        purpose: input.purpose,
        phoneE164: input.phoneE164,
        category: providerErr.category,
        deliveryState: "DELIVERY_UNKNOWN",
        durationMs: Date.now() - started,
      })
      return result("unknown")
    }

    await challenges.updateOne(
      { _id },
      {
        $set: {
          status: "failed",
          delivery_state: providerErr?.category === "provider_rejected" ? "PROVIDER_REJECTED" : "REQUEST_FAILED",
          error_category: providerErr?.category ?? "internal",
          send_duration_ms: Date.now() - started,
          ...(providerErr?.httpStatus ? { provider_http_status: providerErr.httpStatus } : {}),
          ...(providerErr?.providerCode ? { provider_code: providerErr.providerCode } : {}),
        },
      },
    )
    await releaseCooldown(db, cooldownKey)
    logOtpEvent({
      event: "otp.send.failed",
      level: "error",
      correlationId,
      provider: provider.name,
      purpose: input.purpose,
      phoneE164: input.phoneE164,
      category: providerErr?.category ?? "internal",
      httpStatus: providerErr?.httpStatus,
      providerCode: providerErr?.providerCode,
      retryable: providerErr?.retryable,
      durationMs: Date.now() - started,
      detail: providerErr ? undefined : error instanceof Error ? error.message : "unknown",
    })
    throw error
  }
}

/**
 * Verifies and atomically consumes a challenge. Returns the bound phone number
 * on success. Failures carry a specific, non-sensitive code so the UI can tell
 * a wrong code from an expired, used or superseded one.
 */
export async function consumeOtpChallenge(input: {
  challengeId: unknown
  phoneE164: string
  purpose: OtpPurpose
  code: unknown
  ip: string
  correlationId?: string
}): Promise<string> {
  if (typeof input.code !== "string" || !/^\d{6}$/.test(input.code)) throw otpError("OTP_INVALID_FORMAT", 400)
  if (typeof input.challengeId !== "string" || !ObjectId.isValid(input.challengeId)) {
    throw otpError("OTP_INVALID_CHALLENGE", 400)
  }

  const db = await getDatabase()
  await ensureOtpIndexes(db)
  await consumeRateLimit(db, "verify-ip", hashIdentifier(input.ip), IP_VERIFIES_PER_HOUR, 60 * 60 * 1000)

  const challenges = db.collection<ChallengeDoc>(OTP_CHALLENGES)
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

  if (!challenge) {
    const existing = await challenges.findOne({ _id, phone_e164: input.phoneE164, purpose: input.purpose })
    if (!existing) throw otpError("OTP_INVALID_CHALLENGE", 400)
    if (existing.status === "consumed") throw otpError("OTP_ALREADY_USED", 400)
    if (existing.status === "superseded") throw otpError("OTP_SUPERSEDED", 400)
    if (existing.status === "locked" || existing.attempts >= MAX_VERIFY_ATTEMPTS) {
      throw otpError("OTP_TOO_MANY_ATTEMPTS", 429)
    }
    if (existing.status === "failed") throw otpError("OTP_INVALID_CHALLENGE", 400)
    if (existing.expires_at.getTime() <= Date.now()) throw otpError("OTP_EXPIRED", 400)
    throw otpError("OTP_INVALID_CHALLENGE", 400)
  }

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
    const attemptsRemaining = Math.max(MAX_VERIFY_ATTEMPTS - challenge.attempts, 0)
    logOtpEvent({
      event: "otp.verify.incorrect",
      level: "warn",
      correlationId: input.correlationId,
      provider: challenge.provider,
      purpose: input.purpose,
      phoneE164: input.phoneE164,
      attemptsUsed: challenge.attempts,
    })
    if (attemptsRemaining === 0) {
      await challenges.updateOne({ _id, status: "pending" }, { $set: { status: "locked" } })
      throw otpError("OTP_TOO_MANY_ATTEMPTS", 429)
    }
    throw otpError("OTP_INCORRECT", 400, { attemptsRemaining })
  }

  const consumed = await challenges.updateOne(
    { _id, status: "pending" },
    { $set: { status: "consumed", consumed_at: new Date() } },
  )
  if (consumed.modifiedCount !== 1) throw otpError("OTP_ALREADY_USED", 400)

  logOtpEvent({
    event: "otp.verify.success",
    correlationId: input.correlationId,
    provider: challenge.provider,
    purpose: input.purpose,
    phoneE164: input.phoneE164,
    attemptsUsed: challenge.attempts,
  })
  return challenge.phone_e164
}

const REPORT_TRANSITIONS: Record<"DELIVERED" | "DELIVERY_FAILED", OtpDeliveryState[]> = {
  DELIVERED: ["REQUEST_PENDING", "PROVIDER_ACCEPTED", "DELIVERY_UNKNOWN"],
  DELIVERY_FAILED: ["REQUEST_PENDING", "PROVIDER_ACCEPTED", "DELIVERY_UNKNOWN"],
}

/**
 * Applies a provider delivery report (DLR) to the matching challenge. Safe to
 * call repeatedly: terminal states are never overwritten, so out-of-order or
 * duplicated reports are ignored. Returns true when the challenge changed.
 */
export async function recordDeliveryReport(input: {
  provider: OtpProvider["name"]
  providerRef: string
  state: "DELIVERED" | "DELIVERY_FAILED"
  providerCode?: string
}): Promise<boolean> {
  const db = await getDatabase()
  const result = await db.collection<ChallengeDoc>(OTP_CHALLENGES).updateOne(
    { provider: input.provider, provider_ref: input.providerRef, delivery_state: { $in: REPORT_TRANSITIONS[input.state] } },
    { $set: { delivery_state: input.state, ...(input.providerCode ? { provider_code: input.providerCode } : {}) } },
  )
  return result.modifiedCount === 1
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
  return forwarded || request.headers.get("x-real-ip") || "unknown"
}
