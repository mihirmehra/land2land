import { cache } from "react"
import { cookies } from "next/headers"
import { ObjectId } from "mongodb"
import bcrypt from "bcryptjs"
import { getDatabase } from "@/lib/mongodb"
import { verifySessionToken } from "@/lib/session-token"

export interface User {
  _id: ObjectId
  username: string
  email: string
  password?: string
  phone_number?: string
  user_type: "customer" | "associate" | "admin"
  admin_role?: string
  admin_permissions?: string[]
  profile_picture?: string
  date_joined: Date
  last_login?: Date
}

async function loadCurrentUser(): Promise<User | null> {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get("auth_token")?.value

    if (!token) return null

    const decoded = verifySessionToken(token)
    if (!decoded || !ObjectId.isValid(decoded.userId)) return null

    const db = await getDatabase()
    const user = await db.collection("users").findOne({ _id: new ObjectId(decoded.userId) })
    return user as User | null
  } catch {
    return null
  }
}

// Deduplicates the lookup when a layout and its page both ask for the user in one render.
export const getCurrentUser = cache(loadCurrentUser)

export async function requireAuth() {
  const user = await getCurrentUser()
  if (!user) {
    throw new Error("Unauthorized")
  }
  return user
}

export async function requireAdmin() {
  const user = await requireAuth()
  if (user.user_type !== "admin") {
    throw new Error("Forbidden")
  }
  return user
}

export async function requireAssociate() {
  const user = await requireAuth()
  if (user.user_type !== "associate" && user.user_type !== "admin") {
    throw new Error("Forbidden")
  }
  return user
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10)
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash)
}
