import { NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { hasAdminPermission } from "@/lib/admin-permissions"
import { newCorrelationId, recordAdminAudit } from "@/lib/admin-audit"
import { getDatabase } from "@/lib/mongodb"
import { normalizeStoredConfig, validatePlatformConfig, type AppUpdateConfig } from "@/lib/app-version"

export const dynamic = "force-dynamic"

const COLLECTION = "app_update_settings"
const NO_STORE = { "Cache-Control": "no-store" }

async function requireAdmin() {
  const user = await getCurrentUser()
  return user && hasAdminPermission(user, "settings.manage") ? user : null
}

export async function GET() {
  const admin = await requireAdmin()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE })

  try {
    const db = await getDatabase()
    const stored = await db.collection(COLLECTION).findOne({ _id: "default" } as any)
    return NextResponse.json(normalizeStoredConfig(stored), { headers: NO_STORE })
  } catch {
    return NextResponse.json({ error: "Unable to load app update settings." }, { status: 500, headers: NO_STORE })
  }
}

export async function PUT(request: Request) {
  const admin = await requireAdmin()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400, headers: NO_STORE })
  }
  const input = (body && typeof body === "object" ? body : {}) as Record<string, unknown>

  const android = validatePlatformConfig("android", input.android)
  if (!android.ok) return NextResponse.json({ error: android.error }, { status: 400, headers: NO_STORE })
  const ios = validatePlatformConfig("ios", input.ios)
  if (!ios.ok) return NextResponse.json({ error: ios.error }, { status: 400, headers: NO_STORE })

  try {
    const db = await getDatabase()
    const collection = db.collection(COLLECTION)
    const before = normalizeStoredConfig(await collection.findOne({ _id: "default" } as any))
    const settings: AppUpdateConfig = { android: android.value, ios: ios.value }
    const now = new Date()

    await collection.updateOne(
      { _id: "default" } as any,
      { $set: { ...settings, updated_by: admin._id, updated_at: now }, $setOnInsert: { created_at: now } },
      { upsert: true },
    )
    await recordAdminAudit(db, {
      actorId: admin._id,
      action: "app_update_settings_updated",
      entityType: "app_update_settings",
      entityId: "default",
      before,
      after: settings,
      correlationId: newCorrelationId(),
    })
    return NextResponse.json(settings, { headers: NO_STORE })
  } catch {
    return NextResponse.json({ error: "Unable to save app update settings." }, { status: 500, headers: NO_STORE })
  }
}
