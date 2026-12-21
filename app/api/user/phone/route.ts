import { NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { getDatabase } from "@/lib/mongodb"
import { normalizePhoneE164 } from "@/lib/phone"
import { clientIp, consumeOtpChallenge, newCorrelationId, otpErrorResponse } from "@/lib/otp-auth"
import { otpError } from "@/lib/otp-auth/errors"
import { findUsersByPhone } from "@/lib/otp-auth/users"

/**
 * Changes the signed-in user's phone number. The new number is only saved after
 * the MSG91 OTP challenge for that exact number has been verified server-side.
 */
export async function POST(request: Request) {
  const requestId = newCorrelationId()
  try {
    const user = await getCurrentUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

    const body = await request.json().catch(() => null)
    if (!body || typeof body !== "object" || Array.isArray(body)) throw otpError("OTP_INVALID_REQUEST", 400)

    const phoneE164 = normalizePhoneE164(body.phone)
    if (!phoneE164) throw otpError("OTP_INVALID_PHONE", 400)

    await consumeOtpChallenge({
      challengeId: body.challenge_id,
      phoneE164,
      purpose: "profile",
      code: body.code,
      accessToken: body.access_token,
      ip: clientIp(request),
      correlationId: requestId,
    })

    const db = await getDatabase()
    const matches = await findUsersByPhone(db, phoneE164)
    if (matches.some((match) => String(match._id) !== String(user._id))) {
      throw otpError("OTP_PHONE_IN_USE", 409)
    }

    const nationalNumber = phoneE164.slice(3)
    const verifiedAt = new Date()
    try {
      await db.collection("users").updateOne(
        { _id: user._id },
        {
          $set: {
            phone_number: nationalNumber,
            phone_e164: phoneE164,
            phone_verified: true,
            verified_phone: nationalNumber,
            phone_verified_at: verifiedAt,
            updated_at: verifiedAt,
          },
        },
      )
    } catch (error) {
      if ((error as { code?: number } | null)?.code === 11000) throw otpError("OTP_PHONE_IN_USE", 409)
      throw error
    }

    return NextResponse.json(
      { success: true, phone_number: nationalNumber, phone_verified: true },
      { headers: { "X-Request-Id": requestId } },
    )
  } catch (error) {
    return otpErrorResponse(error, requestId)
  }
}
