import { createPublicKey, verify as verifySignature } from "node:crypto"
import { cookies } from "next/headers"
import { NextResponse } from "next/server"
import { getDatabase } from "@/lib/mongodb"
import { createSessionToken, verifySessionToken } from "@/lib/session-token"
import {
  parseSocialUserType,
  SOCIAL_USER_TYPE_REQUIRED_MESSAGE,
  socialRoleMismatch,
  type SocialUserType,
} from "@/lib/social-account-type"

const FIREBASE_PROJECT_ID = "land2land-b3657"
const firebaseKeysUrl = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"

type FirebaseKey = { kid: string; n: string; e: string; kty: string }
type FirebaseClaims = {
  aud?: string
  iss?: string
  sub?: string
  exp?: number
  iat?: number
  auth_time?: number
  email?: string
  email_verified?: boolean
  name?: string
  picture?: string
}
type VerifiedIdentity = {
  uid: string
  email: string
  displayName: string
  photoURL: string | null
}

class GoogleAuthError extends Error {
  constructor(message: string, readonly status = 401) {
    super(message)
  }
}

function decodeTokenPart<T>(part: string): T {
  try {
    return JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as T
  } catch {
    throw new GoogleAuthError("Invalid Google identity token")
  }
}

async function verifyFirebaseIdToken(token: string): Promise<VerifiedIdentity> {
  const parts = token.split(".")
  if (parts.length !== 3 || token.length > 12_000) {
    throw new GoogleAuthError("Invalid Google identity token")
  }

  const header = decodeTokenPart<{ alg?: string; typ?: string; kid?: string }>(parts[0])
  if (header.alg !== "RS256" || header.typ !== "JWT" || !header.kid) {
    throw new GoogleAuthError("Invalid Google identity token")
  }

  const response = await fetch(firebaseKeysUrl, { next: { revalidate: 3600 } })
  if (!response.ok) throw new GoogleAuthError("Unable to verify Google identity", 503)
  const keySet = await response.json() as { keys?: FirebaseKey[] }
  const jwk = keySet.keys?.find((key) => key.kid === header.kid && key.kty === "RSA")
  if (!jwk) throw new GoogleAuthError("Unable to verify Google identity", 503)

  const key = createPublicKey({ key: jwk, format: "jwk" })
  const validSignature = verifySignature(
    "RSA-SHA256",
    Buffer.from(`${parts[0]}.${parts[1]}`),
    key,
    Buffer.from(parts[2], "base64url"),
  )
  if (!validSignature) throw new GoogleAuthError("Invalid Google identity token")

  const claims = decodeTokenPart<FirebaseClaims>(parts[1])
  const now = Math.floor(Date.now() / 1000)
  if (
    claims.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
    claims.aud !== FIREBASE_PROJECT_ID ||
    typeof claims.sub !== "string" || claims.sub.length < 1 || claims.sub.length > 128 ||
    typeof claims.exp !== "number" || claims.exp <= now ||
    typeof claims.iat !== "number" || claims.iat > now + 30 || claims.iat < now - 3600 ||
    typeof claims.auth_time !== "number" || claims.auth_time > now + 30 ||
    typeof claims.email !== "string" || !claims.email.includes("@") ||
    claims.email_verified !== true
  ) {
    throw new GoogleAuthError("Google identity token is invalid, expired, or has an unverified email")
  }

  return {
    uid: claims.sub,
    email: claims.email.trim().toLowerCase(),
    displayName: typeof claims.name === "string" ? claims.name.trim().slice(0, 120) : "",
    photoURL: typeof claims.picture === "string" ? claims.picture : null,
  }
}

function safeUsername(displayName: string, uid: string) {
  const base = displayName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 32)
  return `${base || "google"}_${uid.slice(0, 8).toLowerCase()}`
}

function assertRoleMatches(existingType: unknown, selected: SocialUserType) {
  const mismatch = socialRoleMismatch(existingType, selected)
  if (mismatch) throw new GoogleAuthError(mismatch.message, mismatch.status)
}

async function authenticateIdentity(identity: VerifiedIdentity, userType: SocialUserType, sessionUserId?: string) {
  if (!process.env.MONGODB_URI) throw new Error("Database is not configured")

  const db = await getDatabase()
  const users = db.collection("users")
  let user = await users.findOne({ firebase_uid: identity.uid })
  let isNewUser = false

  if (user) {
    assertRoleMatches(user.user_type, userType)
  } else {
    const existingByEmail = await users.findOne({ email: identity.email })
    if (existingByEmail) {
      // Checked before linking so a wrong-role attempt never attaches this sign-in to the account.
      assertRoleMatches(existingByEmail.user_type, userType)
      const alreadyVerified = existingByEmail.is_verified === true || existingByEmail.email_verified === true
      const currentSessionOwnsAccount = Boolean(
        sessionUserId && existingByEmail._id.toString() === sessionUserId,
      )
      if (!alreadyVerified && !currentSessionOwnsAccount) {
        throw new GoogleAuthError(
          "An account already uses this email. Sign in with that account first, then retry Google sign-in to link it securely.",
          409,
        )
      }

      await users.updateOne(
        { _id: existingByEmail._id, firebase_uid: { $exists: false } },
        { $set: { firebase_uid: identity.uid, last_login: new Date() } },
      )
      user = await users.findOne({ _id: existingByEmail._id })
      if (!user || user.firebase_uid !== identity.uid) {
        throw new GoogleAuthError("This account is already linked to another sign-in method", 409)
      }
    } else {
      const now = new Date()
      const newUser = {
        username: safeUsername(identity.displayName, identity.uid),
        display_name: identity.displayName || "Land2Land user",
        email: identity.email,
        password: null,
        phone_number: null,
        user_type: userType,
        ...(userType === "associate" ? { welcome_benefit_eligible: true, welcome_benefit_state: "pending" } : {}),
        profile_picture: identity.photoURL,
        date_joined: now,
        last_login: now,
        firebase_uid: identity.uid,
        auth_provider: "google",
        is_verified: true,
      }

      try {
        const result = await users.insertOne(newUser)
        user = { ...newUser, _id: result.insertedId }
        isNewUser = true
      } catch (error) {
        if ((error as { code?: number })?.code !== 11000) throw error
        user = await users.findOne({ $or: [{ firebase_uid: identity.uid }, { email: identity.email }] })
        if (!user) throw new GoogleAuthError("An account with this email already exists", 409)
        assertRoleMatches(user.user_type, userType)
      }
    }
  }

  if (!user) throw new GoogleAuthError("Unable to create or load your account", 500)
  await users.updateOne({ _id: user._id }, { $set: { last_login: new Date() } })
  const token = createSessionToken({ userId: user._id, email: user.email })

  return {
    token,
    isNewUser,
    user: {
      id: user._id.toString(),
      email: user.email,
      username: user.username,
      user_type: user.user_type,
      profile_picture: user.profile_picture,
    },
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null) as { idToken?: unknown; userType?: unknown } | null
    if (typeof body?.idToken !== "string" || !body.idToken) {
      return NextResponse.json({ error: "Missing Google identity token" }, { status: 400 })
    }
    const userType = parseSocialUserType(body.userType)
    if (!userType) {
      return NextResponse.json({ error: SOCIAL_USER_TYPE_REQUIRED_MESSAGE }, { status: 400 })
    }

    const identity = await verifyFirebaseIdToken(body.idToken)
    const cookieStore = await cookies()
    let sessionUserId: string | undefined
    try {
      sessionUserId = verifySessionToken(cookieStore.get("auth_token")?.value)?.userId
    } catch {
      sessionUserId = undefined
    }
    const result = await authenticateIdentity(identity, userType, sessionUserId)
    cookieStore.set("auth_token", result.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60,
      path: "/",
    })

    return NextResponse.json({
      success: true,
      message: result.isNewUser ? "Account created successfully" : "Logged in successfully",
      user: result.user,
    })
  } catch (error) {
    if (error instanceof GoogleAuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    console.error("[Google auth] Authentication failed")
    return NextResponse.json({ error: "Google authentication failed. Please try again." }, { status: 500 })
  }
}
