import { getDatabase } from "@/lib/mongodb"
import { normalizePhoneE164 } from "@/lib/phone"
import {
  clientIp,
  newCorrelationId,
  otpErrorResponse,
  startOtpChallenge,
  type OtpPurpose,
} from "@/lib/otp-auth"
import { otpError } from "@/lib/otp-auth/errors"
import { isOtpLoginEligible, findUsersByPhone } from "@/lib/otp-auth/users"

export async function POST(request: Request) {
  const requestId = newCorrelationId()
  try {
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== "object" || Array.isArray(body)) throw otpError("OTP_INVALID_REQUEST", 400)

    const purpose = body.purpose as OtpPurpose
    if (purpose !== "login" && purpose !== "register") throw otpError("OTP_INVALID_REQUEST", 400)

    const phoneE164 = normalizePhoneE164(body.phone, body.country_code ?? "91")
    if (!phoneE164) throw otpError("OTP_INVALID_PHONE", 400)

    const db = await getDatabase()
    const matches = await findUsersByPhone(db, phoneE164)

    if (purpose === "register" && matches.length > 0) throw otpError("OTP_ALREADY_REGISTERED", 409)

    // Login always answers the same way. Unknown, ambiguous and ineligible (admin)
    // numbers get an undeliverable challenge, so the response never reveals
    // whether an account exists or what kind it is.
    const deliver = purpose === "register" || (matches.length === 1 && isOtpLoginEligible(matches[0]))
    const result = await startOtpChallenge({
      phoneE164,
      purpose,
      ip: clientIp(request),
      deliver,
      correlationId: requestId,
    })

    // "unknown" delivery is only reported for registration; on login it would
    // reveal that the number belongs to a real account.
    const delivery = purpose === "register" && result.delivery === "unknown" ? "unknown" : "accepted"

    return Response.json(
      {
        success: true,
        challenge_id: result.challengeId,
        expires_at: result.expiresAt.toISOString(),
        resend_after_ms: result.resendAfterMs,
        delivery,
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
