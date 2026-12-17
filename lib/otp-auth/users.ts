import type { Db, Document, WithId } from "mongodb"
import { cookies } from "next/headers"
import { legacyPhoneVariants } from "@/lib/phone"
import { createSessionToken } from "@/lib/session-token"

/** Returns up to two users matching the number so callers can reject ambiguous matches. */
export async function findUsersByPhone(db: Db, phoneE164: string): Promise<WithId<Document>[]> {
  return db
    .collection("users")
    .find(
      { $or: [{ phone_e164: phoneE164 }, { phone_number: { $in: legacyPhoneVariants(phoneE164) } }] },
      { projection: { password: 0 } },
    )
    .limit(2)
    .toArray()
}

export async function setAuthSessionCookie(user: { _id: unknown; email?: string | null }) {
  const token = createSessionToken({ userId: user._id, email: user.email ?? null })
  const cookieStore = await cookies()
  cookieStore.set("auth_token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 7 * 24 * 60 * 60,
    path: "/",
  })
}
