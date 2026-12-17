import { getDatabase } from "@/lib/mongodb"
import { dashboardPathFor } from "@/lib/dashboard-path"
import { legacyPhoneNumberFor, normalizePhoneE164 } from "@/lib/phone"
import { clientIp, consumeOtpChallenge, OtpError, otpErrorResponse } from "@/lib/otp-auth"
import { findUsersByPhone, setAuthSessionCookie } from "@/lib/otp-auth/users"

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== "object") throw new OtpError("Invalid request.", 400)

    const phoneE164 = normalizePhoneE164(body.phone, body.country_code ?? "91")
    if (!phoneE164) throw new OtpError("Enter a valid mobile number.", 400)

    await consumeOtpChallenge({
      challengeId: body.challenge_id,
      code: body.code,
      phoneE164,
      purpose: "login",
      ip: clientIp(request),
    })

    const db = await getDatabase()
    const matches = await findUsersByPhone(db, phoneE164)
    if (matches.length !== 1) {
      if (matches.length > 1) console.error("[otp-auth] ambiguous phone login rejected")
      throw new OtpError("We could not sign you in with this number. Try another sign-in method.", 401)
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
      if ((error as { code?: number })?.code === 11000) {
        throw new OtpError("We could not sign you in with this number. Try another sign-in method.", 401)
      }
      throw error
    }

    await setAuthSessionCookie(user)
    const userType = typeof user.user_type === "string" ? user.user_type : "customer"

    return Response.json({
      success: true,
      user: { id: user._id, username: user.username, email: user.email ?? null, user_type: userType },
      redirect: dashboardPathFor(userType),
    })
  } catch (error) {
    return otpErrorResponse(error)
  }
}
