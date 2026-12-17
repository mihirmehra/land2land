import { getDatabase } from "@/lib/mongodb"
import { normalizePhoneE164 } from "@/lib/phone"
import { clientIp, OtpError, otpErrorResponse, startOtpChallenge, type OtpPurpose } from "@/lib/otp-auth"
import { findUsersByPhone } from "@/lib/otp-auth/users"

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== "object") throw new OtpError("Invalid request.", 400)

    const purpose = body.purpose as OtpPurpose
    if (purpose !== "login" && purpose !== "register") throw new OtpError("Invalid request.", 400)

    const phoneE164 = normalizePhoneE164(body.phone, body.country_code ?? "91")
    if (!phoneE164) throw new OtpError("Enter a valid mobile number.", 400)

    const db = await getDatabase()
    const matches = await findUsersByPhone(db, phoneE164)

    if (purpose === "register" && matches.length > 0) {
      throw new OtpError("This mobile number is already registered. Please log in instead.", 409)
    }

    // Login always answers the same way; unknown or ambiguous numbers get an
    // undeliverable challenge so the response does not reveal account existence.
    const deliver = purpose === "register" || matches.length === 1
    const result = await startOtpChallenge({ phoneE164, purpose, ip: clientIp(request), deliver })

    return Response.json({
      success: true,
      challenge_id: result.challengeId,
      expires_at: result.expiresAt.toISOString(),
      resend_after_ms: result.resendAfterMs,
      message: "If this number can receive a code, it has been sent.",
    })
  } catch (error) {
    return otpErrorResponse(error)
  }
}
