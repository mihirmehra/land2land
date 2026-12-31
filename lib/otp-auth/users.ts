import type { Db, Document, WithId } from "mongodb"
import { cookies } from "next/headers"
import { legacyPhoneVariants, normalizePhoneE164 } from "@/lib/phone"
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

/**
 * Admin accounts must sign in with a password: a phone OTP alone is not an
 * adequate factor for the highest-privilege role.
 */
export function isOtpLoginEligible(user: Record<string, unknown>): boolean {
  return user.user_type !== "admin"
}

export const DELETED_ACCOUNTS_COLLECTION = "deleted_accounts"

export type LoginAccountState =
  | "ok"
  | "not_registered"
  | "deleted"
  | "deactivated"
  | "suspended"
  | "password_only"
  | "ambiguous"

/** Maps the stored account state onto the state shown to someone signing in. */
export function accountRestriction(user: Record<string, unknown>): "deactivated" | "suspended" | null {
  if (user.account_status === "suspended") return "suspended"
  if (user.account_status === "inactive" || user.is_active === false) return "deactivated"
  return null
}

export function classifyLoginAccount(matches: Record<string, unknown>[], wasDeleted: boolean): LoginAccountState {
  if (matches.length === 0) return wasDeleted ? "deleted" : "not_registered"
  if (matches.length > 1) return "ambiguous"
  const restriction = accountRestriction(matches[0])
  if (restriction) return restriction
  if (!isOtpLoginEligible(matches[0])) return "password_only"
  return "ok"
}

/** Records that an account existed so a later sign-in can say it was deleted instead of "not registered". */
export async function recordDeletedAccount(
  db: Db,
  user: { _id: unknown; phone_e164?: unknown; phone_number?: unknown; email?: unknown },
) {
  const phoneE164 =
    typeof user.phone_e164 === "string" && user.phone_e164
      ? user.phone_e164
      : normalizePhoneE164(typeof user.phone_number === "string" ? user.phone_number : "")
  const email = typeof user.email === "string" && user.email ? user.email.trim().toLowerCase() : null
  if (!phoneE164 && !email) return
  await db.collection(DELETED_ACCOUNTS_COLLECTION).insertOne({
    user_id: String(user._id),
    phone_e164: phoneE164 ?? null,
    email,
    deleted_at: new Date(),
  })
}

export async function wasAccountDeleted(db: Db, phoneE164: string): Promise<boolean> {
  const found = await db
    .collection(DELETED_ACCOUNTS_COLLECTION)
    .findOne({ phone_e164: phoneE164 }, { projection: { _id: 1 } })
  return Boolean(found)
}

/** A fresh registration replaces any earlier deletion record for the same number or email. */
export async function clearDeletedAccountRecords(db: Db, phoneE164: string | null, email: string | null) {
  const clauses: Record<string, string>[] = []
  if (phoneE164) clauses.push({ phone_e164: phoneE164 })
  if (email) clauses.push({ email })
  if (clauses.length === 0) return
  await db.collection(DELETED_ACCOUNTS_COLLECTION).deleteMany({ $or: clauses })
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
