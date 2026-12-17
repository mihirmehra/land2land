import { getDatabase } from "@/lib/mongodb"
import bcrypt from "bcryptjs"
import { NextResponse } from "next/server"
import {
  sendEmail,
  welcomeUserTemplate,
  newUserAdminTemplate,
} from "@/lib/email"

const COMPANY_EMAIL = process.env.SMTP_USER || "land2land.comfobirth@gmail.com"

export async function POST(request: Request) {
  try {
    if (!process.env.MONGODB_URI) {
      return NextResponse.json(
        { error: "Database is not configured. Please contact the administrator." },
        { status: 503 }
      )
    }

    const body = await request.json()
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid registration details" }, { status: 400 })
    }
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
    const existingUser = await collection.findOne({
      $or: [
        { email: email.toLowerCase() },
        { username: username.toLowerCase() },
      ],
    })

    if (existingUser) {
      return NextResponse.json(
        { error: "User already exists" },
        { status: 409 }
      )
    }

    const phoneDigits = String(phone_number).replace(/\D/g, "").slice(-10)
    if (!/^[6-9]\d{9}$/.test(phoneDigits)) {
      return NextResponse.json({ error: "Enter a valid 10-digit Indian mobile number." }, { status: 400 })
    }
    if (String(username).trim().length < 2 || String(username).trim().length > 80 || String(password).length > 128) {
      return NextResponse.json({ error: "Name or password is outside the allowed length." }, { status: 400 })
    }

    const welcomeSettings = userType === "associate"
      ? await db.collection("welcome_benefit_settings").findOne({ _id: "default" } as any)
      : null
    const welcomeCreditAmount = 5

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10)

    // New associate accounts can earn the one-time welcome benefit after profile verification.
    const result = await collection.insertOne({
      username: username.trim().toLowerCase(),
      display_name: username.trim(),
      email: email.trim().toLowerCase(),
      password: hashedPassword,
      phone_number: phoneDigits,
      ...(userType === "associate" && typeof company_name === "string" && company_name.trim()
        ? { company_name: company_name.trim().slice(0, 120) }
        : {}),
      phone_verified: false,
      verified_phone: null,
      user_type: userType,
      ...(userType === "associate" ? { welcome_benefit_eligible: true, welcome_benefit_state: "pending" } : {}),
      date_joined: new Date(),
      profile_picture: null,
    })

    // Send welcome email to user
    await sendEmail({
      to: email,
      subject: `Welcome to Land2Land!`,
      html: welcomeUserTemplate({
        name: username,
        email,
        user_type: userType,
      }),
    })

    // Send notification to admin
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
