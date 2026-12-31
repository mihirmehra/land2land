import { getCurrentUser } from "@/lib/auth"
import { getDatabase } from "@/lib/mongodb"
import { normalizePhoneE164 } from "@/lib/phone"
import {
  clientIp,
  getOtpProvider,
  newCorrelationId,
  otpErrorResponse,
  resendClientDrivenChallenge,
  startOtpChallenge,
  type OtpPurpose,
} from "@/lib/otp-auth"
import { otpError } from "@/lib/otp-auth/errors"
import { msg91IdentifierFor } from "@/lib/otp-auth/providers/msg91"
import { classifyLoginAccount, findUsersByPhone, wasAccountDeleted } from "@/lib/otp-auth/users"
import { enforceRateLimit, RATE_LIMIT_PRESETS } from "@/lib/rate-limit"

export async function POST(request: Request) {
  const requestId = newCorrelationId()
  try {
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== "object" || Array.isArray(body)) throw otpError("OTP_INVALID_REQUEST", 400)

    const purpose = body.purpose as OtpPurpose
    if (purpose !== "login" && purpose !== "register" && purpose !== "profile" && purpose !== "enquiry") throw otpError("OTP_INVALID_REQUEST", 400)

    const phoneE164 = normalizePhoneE164(body.phone)
    if (!phoneE164) throw otpError("OTP_INVALID_PHONE", 400)

    // Login and register answer whether a number is known, so cap lookups per number and per IP.
    if (purpose === "login" || purpose === "register") {
      const limited = await enforceRateLimit(request, RATE_LIMIT_PRESETS.login, { identifier: phoneE164 })
      if (limited) return limited
    }

    const db = await getDatabase()
    const matches = await findUsersByPhone(db, phoneE164)

    if (purpose === "register") {
      if (matches.length > 0) throw otpError("OTP_ALREADY_REGISTERED", 409)
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : ""
      if (email && (await db.collection("users").findOne({ email }, { projection: { _id: 1 } }))) {
        throw otpError("OTP_EMAIL_REGISTERED", 409)
      }
    }

    if (purpose === "login") {
      const state = classifyLoginAccount(matches, matches.length === 0 && (await wasAccountDeleted(db, phoneE164)))
      const loginErrors = {
        not_registered: ["OTP_NOT_REGISTERED", 404],
        deleted: ["OTP_ACCOUNT_DELETED", 410],
        deactivated: ["OTP_ACCOUNT_DEACTIVATED", 403],
        suspended: ["OTP_ACCOUNT_SUSPENDED", 403],
        password_only: ["OTP_PASSWORD_ONLY", 403],
        ambiguous: ["OTP_PHONE_AMBIGUOUS", 409],
      } as const
      if (state !== "ok") {
        const [code, status] = loginErrors[state]
        throw otpError(code, status)
      }
    }

    if (purpose === "profile") {
      const currentUser = await getCurrentUser()
      if (!currentUser) throw otpError("OTP_INVALID_REQUEST", 401)
      if (matches.some((match) => String(match._id) !== String(currentUser._id))) {
        throw otpError("OTP_PHONE_IN_USE", 409)
      }
    }

    // Login only reaches this point for a single, active, OTP-eligible account.
    const deliver = true
    const resendChallengeId = typeof body.resend_challenge_id === "string" ? body.resend_challenge_id : null
    const result = resendChallengeId
      ? await resendClientDrivenChallenge({
          challengeId: resendChallengeId,
          phoneE164,
          purpose,
          ip: clientIp(request),
          correlationId: requestId,
        })
      : await startOtpChallenge({
          phoneE164,
          purpose,
          ip: clientIp(request),
          deliver,
          correlationId: requestId,
        })

    // "unknown" delivery is only reported for registration; on login it would
    // reveal that the number belongs to a real account.
    const delivery = purpose === "register" && result.delivery === "unknown" ? "unknown" : "accepted"

    // With a client-driven provider (MSG91) the browser widget sends the OTP.
    // `send` is false for undeliverable login numbers so the response shape
    // stays identical and never reveals whether an account exists.
    const widget =
      getOtpProvider().clientDriven === true
        ? {
            provider: "msg91",
            identifier: msg91IdentifierFor(phoneE164),
            send: result.delivery === "client",
            retry: resendChallengeId !== null,
          }
        : undefined

    return Response.json(
      {
        success: true,
        challenge_id: result.challengeId,
        expires_at: result.expiresAt.toISOString(),
        resend_after_ms: result.resendAfterMs,
        delivery,
        ...(widget ? { widget } : {}),
        message:
          delivery === "unknown"
            ? "Your OTP is being processed. Please wait a moment before requesting another."
            : "OTP request submitted successfully. Please check your mobile phone.",
        request_id: requestId,
      },
      { headers: { "X-Request-Id": requestId } },
    )
  } catch (error) {
    return otpErrorResponse(error, requestId)
  }
}
