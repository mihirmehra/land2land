import { getDatabase } from "@/lib/mongodb"
import { enforceRateLimit, RATE_LIMIT_PRESETS } from "@/lib/rate-limit"
import bcrypt from "bcryptjs"
import { NextResponse } from "next/server"
import {
  sendEmail,
  welcomeUserTemplate,
  newUserAdminTemplate,
} from "@/lib/email"
import { legacyPhoneNumberFor, normalizePhoneE164 } from "@/lib/phone"
import { clientIp, consumeOtpChallenge, otpErrorResponse } from "@/lib/otp-auth"
import { clearDeletedAccountRecords, findUsersByPhone, setAuthSessionCookie } from "@/lib/otp-auth/users"
import { dashboardPathFor } from "@/lib/dashboard-path"

const COMPANY_EMAIL = process.env.SMTP_USER || "land2land.comfobirth@gmail.com"

export async function POST(request: Request) {
  try {
    if (!process.env.MONGODB_URI) {
      return NextResponse.json(
        { error: "Database is not configured. Please contact the administrator." },
        { status: 503 }
      )
    }

    const body = await request.json().catch(() => null)
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid registration details" }, { status: 400 })
    }
    const limited = await enforceRateLimit(request, RATE_LIMIT_PRESETS.register, { identifier: typeof body.email === "string" ? body.email : null })
    if (limited) return limited
    const { username, email, password, phone_number, company_name, user_type } = body
    const userType = user_type || "customer"

    if (userType !== "customer" && userType !== "associate") {
      return NextResponse.json({ error: "This account type must be created by an administrator." }, { status: 403 })
    }

    // Validate required fields
    if (typeof username !== "string" || typeof email !== "string" || typeof password !== "string" || typeof phone_number !== "string" || !username.trim() || !email.trim() || !password || !phone_number.trim()) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      )
    }

    // Validate email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email.trim())) {
      return NextResponse.json(
        { error: "Invalid email address" },
        { status: 400 }
      )
    }

    // Validate password
    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters" },
        { status: 400 }
      )
    }

    const db = await getDatabase()
    const collection = db.collection("users")

    // Check if user exists
    const normalizedEmail = email.trim().toLowerCase()
    const existingEmail = await collection.findOne({ email: normalizedEmail }, { projection: { _id: 1 } })
    if (existingEmail) {
      return NextResponse.json(
        { error: "This email address is already registered. Please log in instead.", code: "EMAIL_ALREADY_REGISTERED" },
        { status: 409 }
      )
    }

    const existingUsername = await collection.findOne(
      { username: username.trim().toLowerCase() },
      { projection: { _id: 1 } },
    )
    if (existingUsername) {
      return NextResponse.json(
        { error: "This name is already taken. Please add your surname or a number to it.", code: "USERNAME_TAKEN" },
        { status: 409 }
      )
    }

    const phoneE164 = normalizePhoneE164(phone_number)
    if (!phoneE164) {
      return NextResponse.json({ error: "Enter a valid mobile number." }, { status: 400 })
    }
    const phoneDigits = legacyPhoneNumberFor(phoneE164)
    if (String(username).trim().length < 2 || String(username).trim().length > 80 || String(password).length > 128) {
      return NextResponse.json({ error: "Name or password is outside the allowed length." }, { status: 400 })
    }

    if ((await findUsersByPhone(db, phoneE164)).length > 0) {
      return NextResponse.json(
        { error: "This mobile number is already registered. Please log in instead.", code: "PHONE_ALREADY_REGISTERED" },
        { status: 409 }
      )
    }

    // Registration requires a verified, unused registration-purpose OTP for this exact number.
    try {
      await consumeOtpChallenge({
        challengeId: body.challenge_id,
        code: body.otp_code,
        accessToken: body.access_token,
        phoneE164,
        purpose: "register",
        ip: clientIp(request),
      })
    } catch (error) {
      return otpErrorResponse(error)
    }
    const phoneVerifiedAt = new Date()

    const welcomeSettings = userType === "associate"
      ? await db.collection("welcome_benefit_settings").findOne({ _id: "default" } as any)
      : null
    const welcomeCreditAmount = 5

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10)

    // New associate accounts can earn the one-time welcome benefit after profile verification.
    let result
    try {
     result = await collection.insertOne({
      username: username.trim().toLowerCase(),
      display_name: username.trim(),
      email: email.trim().toLowerCase(),
      password: hashedPassword,
      phone_number: phoneDigits,
      phone_e164: phoneE164,
      ...(userType === "associate" && typeof company_name === "string" && company_name.trim()
        ? { company_name: company_name.trim().slice(0, 120) }
        : {}),
      phone_verified: true,
      verified_phone: phoneDigits,
      phone_verified_at: phoneVerifiedAt,
      user_type: userType,
      ...(userType === "associate" ? { welcome_benefit_eligible: true, welcome_benefit_state: "pending" } : {}),
      date_joined: new Date(),
      profile_picture: null,
     })
    } catch (error) {
      // The unique phone_e164 index closes the race between concurrent registrations.
      if ((error as { code?: number })?.code === 11000) {
        return NextResponse.json(
          { error: "This mobile number is already registered. Please log in instead." },
          { status: 409 }
        )
      }
      throw error
    }

    await clearDeletedAccountRecords(db, phoneE164, normalizedEmail).catch(() => {})
    await setAuthSessionCookie({ _id: result.insertedId, email: normalizedEmail })

    // The account already exists and is signed in; a mail failure must not turn into a 500.
    try {
      await sendEmail({
        to: email,
        subject: `Welcome to Land2Land!`,
        html: welcomeUserTemplate({
          name: username,
          email,
          user_type: userType,
        }),
      })
      await sendEmail({
        to: COMPANY_EMAIL,
        subject: `New User Registration: ${username}`,
        html: newUserAdminTemplate({
          name: username,
          email,
          phone: phone_number,
          user_type: userType,
        }),
      })
    } catch (error) {
      console.error("[Register API] Notification email failed:", error instanceof Error ? error.message : error)
    }

    return NextResponse.json(
      {
        success: true,
        message: "Account created successfully",
        user: {
          id: result.insertedId,
          username,
          email,
          user_type: userType,
        },
        redirect: dashboardPathFor(userType),
        ...(userType === "associate" ? {
          welcome_benefit: {
            enabled: welcomeSettings?.enabled !== false,
            credit_quantity: welcomeCreditAmount,
          },
        } : {}),
      },
      { status: 201 }
    )
  } catch (error) {
    console.error("[Register API] Error:", error)
    return NextResponse.json(
      { error: "Registration failed" },
      { status: 500 }
    )
  }
}
