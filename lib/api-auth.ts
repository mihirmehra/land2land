import { NextResponse } from "next/server"
import { getCurrentUser, type User } from "@/lib/auth"

export type ApiAuthResult = { ok: true; user: User } | { ok: false; response: NextResponse }

const NO_STORE = { "Cache-Control": "no-store" }

function deny(status: 401 | 403, error: string): ApiAuthResult {
  return { ok: false, response: NextResponse.json({ error }, { status, headers: NO_STORE }) }
}

export async function requireAdminApi(): Promise<ApiAuthResult> {
  const user = await getCurrentUser()
  if (!user) return deny(401, "Unauthorized")
  if (user.user_type !== "admin") return deny(403, "Forbidden")
  return { ok: true, user }
}
