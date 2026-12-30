import { NextResponse } from "next/server"
import { getCurrentUser, type User } from "@/lib/auth"
import { hasAdminPermission, type AdminPermission } from "@/lib/admin-permissions"

export type ApiAuthResult = { ok: true; user: User } | { ok: false; response: NextResponse }

const NO_STORE = { "Cache-Control": "no-store" }

function deny(status: 401 | 403, error: string): ApiAuthResult {
  return { ok: false, response: NextResponse.json({ error }, { status, headers: NO_STORE }) }
}

/**
 * Requires a signed-in admin. When a permission is given, the admin's role (or extra
 * permissions) must include it. Admins with no stored role keep full access.
 */
export async function requireAdminApi(permission?: AdminPermission): Promise<ApiAuthResult> {
  const user = await getCurrentUser()
  if (!user) return deny(401, "Unauthorized")
  if (user.user_type !== "admin") return deny(403, "Forbidden")
  if (permission && !hasAdminPermission(user, permission)) {
    return deny(403, "You do not have permission to perform this action.")
  }
  return { ok: true, user }
}
