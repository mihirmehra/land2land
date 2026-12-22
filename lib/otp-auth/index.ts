import crypto from "crypto"
import { ObjectId, type Db } from "mongodb"
import { getDatabase } from "@/lib/mongodb"
import { isIndianE164 } from "@/lib/phone"
import { OtpError, otpError, otpErrorResponse } from "./errors"
import { logOtpEvent, newCorrelationId } from "./log"
import { airtelProvider } from "./providers/airtel"
import {
  hashAccessToken,
  identifierMatchesPhone,
  isPlausibleAccessToken,
  msg91Provider,
  verifyMsg91AccessToken,
} from "./providers/msg91"
import { twilioProvider } from "./providers/twilio"
import { twoFactorProvider } from "./providers/two-factor"
import { OtpProviderError, providerError, type OtpDeliveryState, type OtpProvider } from "./providers/types"

export { OtpError, otpErrorResponse, OtpProviderError }
export { newCorrelationId }
export type { OtpDeliveryState }

export type OtpPurpose = "login" | "register" | "profile" | "enquiry"

export const OTP_TTL_MS = 5 * 60 * 1000
export const RESEND_COOLDOWN_MS = 45 * 1000
export const MAX_VERIFY_ATTEMPTS = 5
const PHONE_SENDS_PER_HOUR = 5
const IP_SENDS_PER_HOUR = 20
const IP_VERIFIES_PER_HOUR = 60

export const OTP_CHALLENGES = "otp_challenges"
export const OTP_RATE_LIMITS = "otp_rate_limits"
/** Fingerprints of MSG91 access tokens already redeemed, so a token works only once. */
export const OTP_USED_TOKENS = "otp_used_widget_tokens"
export const MAX_WIDGET_RESENDS = 3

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
  /** Client-driven providers only: how many times the browser asked to resend. */
  resend_count?: number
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

function providerByName(value: string | undefined): OtpProvider | null {
  const selected = (value || "").trim().toLowerCase().replace(/[\s_-]/g, "")
  if (selected === "twilio") return twilioProvider
  if (selected === "2factor" || selected === "twofactor") return twoFactorProvider
  if (selected === "airtel" || selected === "airteliq") return airtelProvider
  if (selected === "msg91") return msg91Provider
  return null
}

/**
 * OTP_PROVIDER is the primary provider. OTP_PROVIDER_2 is used only when the
 * primary is missing or not fully configured, so a half-set-up provider never
 * blocks sign-in while a working one is available.
 */
export function getOtpProvider(): OtpProvider {
  const candidates = [providerByName(process.env.OTP_PROVIDER), providerByName(process.env.OTP_PROVIDER_2)].filter(
    (provider): provider is OtpProvider => provider !== null,
  )
  if (!candidates.length) {
    throw providerError("configuration", "OTP_PROVIDER must be one of: airtel, twilio, 2factor, msg91.")
  }
  const configured = candidates.find((provider) => provider.diagnostics?.().configured !== false)
  return configured ?? candidates[0]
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
      db.collection(OTP_USED_TOKENS).createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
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
  /**
   * "accepted": provider acknowledged the request. "unknown": it may or may not have arrived.
   * "client": the browser widget must now send the OTP; nothing has been sent yet.
   */
  delivery: "accepted" | "unknown" | "not_sent" | "client"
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

  if (provider.clientDriven) {
    logOtpEvent({
      event: input.deliver ? "otp.challenge.awaiting_widget" : "otp.send.skipped",
      correlationId,
      provider: provider.name,
      purpose: input.purpose,
      phoneE164: input.phoneE164,
      deliveryState: doc.delivery_state,
    })
    return result(input.deliver ? "client" : "not_sent")
  }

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
 * Server-side proof for the MSG91 widget: the access token must be valid at
 * MSG91, issued for this challenge's number, and never redeemed before.
 */
async function confirmWidgetToken(
  db: Db,
  challenge: ChallengeDoc,
  accessToken: string,
  correlationId?: string,
): Promise<boolean> {
  let verified: { identifier: string }
  try {
    verified = await verifyMsg91AccessToken(accessToken)
  } catch (error) {
    if (error instanceof OtpProviderError && error.category === "provider_rejected") return false
    // MSG91 or our configuration failed: that is not the user's wrong guess, so give the attempt back.
    await db
      .collection<ChallengeDoc>(OTP_CHALLENGES)
      .updateOne({ _id: challenge._id, status: "pending" }, { $inc: { attempts: -1 } })
      .catch(() => undefined)
    throw error
  }

  if (!identifierMatchesPhone(verified.identifier, challenge.phone_e164)) {
    logOtpEvent({
      event: "otp.verify.identifier_mismatch",
      level: "warn",
      correlationId,
      provider: challenge.provider,
      purpose: challenge.purpose,
      phoneE164: challenge.phone_e164,
    })
    return false
  }

  const now = new Date()
  try {
    await db.collection<{ _id: string }>(OTP_USED_TOKENS).insertOne({
      _id: hashAccessToken(accessToken),
      challenge_id: challenge._id.toHexString(),
      created_at: now,
      expires_at: new Date(now.getTime() + 24 * 60 * 60 * 1000),
    } as never)
  } catch (error) {
    if ((error as { code?: number } | null)?.code === 11000) return false
    throw error
  }
  return true
}

/**
 * Re-sends through the widget for an existing challenge. The browser performs
 * the retry with the original MSG91 request id; this gate keeps the cooldown,
 * rate limits and a hard resend cap enforced on the server.
 */
export async function resendClientDrivenChallenge(input: {
  challengeId: unknown
  phoneE164: string
  purpose: OtpPurpose
  ip: string
  correlationId?: string
}): Promise<StartedChallenge> {
  const provider = getOtpProvider()
  provider.assertConfigured()
  if (!provider.clientDriven) throw otpError("OTP_INVALID_REQUEST", 400)
  if (typeof input.challengeId !== "string" || !ObjectId.isValid(input.challengeId)) {
    throw otpError("OTP_INVALID_CHALLENGE", 400)
  }

  const db = await getDatabase()
  await ensureOtpIndexes(db)
  const challenges = db.collection<ChallengeDoc>(OTP_CHALLENGES)
  const _id = new ObjectId(input.challengeId)

  const existing = await challenges.findOne({
    _id,
    phone_e164: input.phoneE164,
    purpose: input.purpose,
    provider: provider.name,
    status: "pending",
    expires_at: { $gt: new Date() },
  })
  if (!existing) throw otpError("OTP_INVALID_CHALLENGE", 400)
  if ((existing.resend_count ?? 0) >= MAX_WIDGET_RESENDS) throw otpError("OTP_RESEND_LIMIT", 429)

  const cooldownKey = `cooldown:${input.purpose}:${hashIdentifier(input.phoneE164)}`
  await claimCooldown(db, cooldownKey, RESEND_COOLDOWN_MS)

  try {
    await consumeRateLimit(db, "send-ip", hashIdentifier(input.ip), IP_SENDS_PER_HOUR, 60 * 60 * 1000)
    await consumeRateLimit(db, "send-phone", hashIdentifier(input.phoneE164), PHONE_SENDS_PER_HOUR, 60 * 60 * 1000)
  } catch (error) {
    await releaseCooldown(db, cooldownKey)
    throw error
  }

  const updated = await challenges.updateOne(
    { _id, status: "pending", $or: [{ resend_count: { $exists: false } }, { resend_count: { $lt: MAX_WIDGET_RESENDS } }] },
    { $inc: { resend_count: 1 } },
  )
  if (updated.modifiedCount !== 1) {
    await releaseCooldown(db, cooldownKey)
    throw otpError("OTP_RESEND_LIMIT", 429)
  }

  logOtpEvent({
    event: "otp.challenge.resend_requested",
    correlationId: input.correlationId,
    provider: provider.name,
    purpose: input.purpose,
    phoneE164: input.phoneE164,
  })
  return {
    challengeId: _id.toHexString(),
    expiresAt: existing.expires_at,
    resendAfterMs: RESEND_COOLDOWN_MS,
    delivery: existing.deliverable ? "client" : "not_sent",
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
  code?: unknown
  /** MSG91 widget access token; presented instead of a code for client-driven providers. */
  accessToken?: unknown
  ip: string
  correlationId?: string
}): Promise<string> {
  const tokenPresented = input.accessToken !== undefined && input.accessToken !== null
  if (tokenPresented) {
    if (!isPlausibleAccessToken(input.accessToken)) throw otpError("OTP_TOKEN_INVALID", 400)
  } else if (typeof input.code !== "string" || !/^\d{6}$/.test(input.code)) {
    throw otpError("OTP_INVALID_FORMAT", 400)
  }
  const accessToken = tokenPresented ? (input.accessToken as string) : null
  const code = typeof input.code === "string" ? input.code : ""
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
    if (challenge.provider === "msg91") {
      // Only a validated widget access token proves ownership; a typed code never does.
      matches = accessToken !== null && (await confirmWidgetToken(db, challenge, accessToken, input.correlationId))
    } else if (accessToken !== null) {
      matches = false
    } else if (challenge.code_hash) {
      const expected = Buffer.from(challenge.code_hash, "hex")
      const actual = Buffer.from(hashCode(_id, code), "hex")
      matches = expected.length === actual.length && crypto.timingSafeEqual(expected, actual)
    } else if (challenge.provider === "twilio" && twilioProvider.check) {
      matches = await twilioProvider.check({ phoneE164: challenge.phone_e164, code })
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
    throw otpError(challenge.provider === "msg91" ? "OTP_TOKEN_INVALID" : "OTP_INCORRECT", 400, { attemptsRemaining })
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
