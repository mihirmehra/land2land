import { getDatabase } from "@/lib/mongodb"
import { dashboardPathFor } from "@/lib/dashboard-path"
import { legacyPhoneNumberFor, normalizePhoneE164 } from "@/lib/phone"
import { clientIp, consumeOtpChallenge, newCorrelationId, otpErrorResponse } from "@/lib/otp-auth"
import { otpError } from "@/lib/otp-auth/errors"
import { logOtpEvent } from "@/lib/otp-auth/log"
import { classifyLoginAccount, findUsersByPhone, setAuthSessionCookie } from "@/lib/otp-auth/users"

export async function POST(request: Request) {
  const requestId = newCorrelationId()
  try {
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== "object" || Array.isArray(body)) throw otpError("OTP_INVALID_REQUEST", 400)

    const phoneE164 = normalizePhoneE164(body.phone)
    if (!phoneE164) throw otpError("OTP_INVALID_PHONE", 400)

    await consumeOtpChallenge({
      challengeId: body.challenge_id,
      code: body.code,
      accessToken: body.access_token,
      phoneE164,
      purpose: "login",
      ip: clientIp(request),
      correlationId: requestId,
    })

    const db = await getDatabase()
    const matches = await findUsersByPhone(db, phoneE164)
    const state = classifyLoginAccount(matches, false)
    if (state !== "ok") {
      logOtpEvent({
        event: "otp.login.rejected",
        level: "warn",
        correlationId: requestId,
        purpose: "login",
        phoneE164,
        detail: `account state: ${state}`,
      })
      // The account can change between sending and verifying the code.
      if (state === "deactivated") throw otpError("OTP_ACCOUNT_DEACTIVATED", 403)
      if (state === "suspended") throw otpError("OTP_ACCOUNT_SUSPENDED", 403)
      if (state === "not_registered") throw otpError("OTP_ACCOUNT_DELETED", 410)
      throw otpError("OTP_NOT_ELIGIBLE", 401)
    }
    const user = matches[0]

    const now = new Date()
    try {
      await db.collection("users").updateOne(
        { _id: user._id },
        {
          $set: {
            phone_e164: phoneE164,
            phone_number: user.phone_number || legacyPhoneNumberFor(phoneE164),
            phone_verified: true,
            verified_phone: user.phone_number || legacyPhoneNumberFor(phoneE164),
            phone_verified_at: now,
            last_login: now,
          },
        },
      )
    } catch (error) {
      // Duplicate key on phone_e164: another account already owns this number.
      if ((error as { code?: number })?.code === 11000) throw otpError("OTP_NOT_ELIGIBLE", 401)
      throw error
    }

    await setAuthSessionCookie(user)
    const userType = typeof user.user_type === "string" ? user.user_type : "customer"

    return Response.json(
      {
        success: true,
        user: { id: user._id, username: user.username, email: user.email ?? null, user_type: userType },
        redirect: dashboardPathFor(userType),
      },
      { headers: { "X-Request-Id": requestId } },
    )
  } catch (error) {
    return otpErrorResponse(error, requestId)
  }
}
