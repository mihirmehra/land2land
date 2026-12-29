import { NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { hasAdminPermission } from "@/lib/admin-permissions"
import { getDatabase } from "@/lib/mongodb"

export const dynamic = "force-dynamic"

const DEFAULT_SETTINGS = {
  enabled: true,
  credit_quantity: 5,
  validity_days: 90,
  require_profile_picture: false,
}

async function requireAdmin() {
  const user = await getCurrentUser()
  return user && hasAdminPermission(user, "settings.manage") ? user : null
}

export async function GET() {
  const admin = await requireAdmin()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  try {
    const db = await getDatabase()
    const stored = await db.collection("welcome_benefit_settings").findOne({ _id: "default" } as any)
    return NextResponse.json({ ...DEFAULT_SETTINGS, ...stored, credit_quantity: 5, _id: undefined })
  } catch {
    return NextResponse.json({ error: "Unable to load welcome benefit settings." }, { status: 500 })
  }
}

export async function PUT(request: Request) {
  const admin = await requireAdmin()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  try {
    const body = await request.json()
    const validityDays = Number(body.validity_days)
    if (!Number.isSafeInteger(validityDays) || validityDays < 1 || validityDays > 365) {
      return NextResponse.json({ error: "Validity must be a whole number between 1 and 365 days." }, { status: 400 })
    }
    if (typeof body.enabled !== "boolean" || typeof body.require_profile_picture !== "boolean") {
      return NextResponse.json({ error: "Enabled and photo requirement must be true or false." }, { status: 400 })
    }

    const db = await getDatabase()
    const now = new Date()
    const settings = {
      enabled: body.enabled,
      validity_days: validityDays,
      require_profile_picture: body.require_profile_picture,
      updated_by: admin._id,
      updated_at: now,
    }
    await db.collection("welcome_benefit_settings").updateOne(
      { _id: "default" } as any,
      { $set: settings, $setOnInsert: { created_at: now } },
      { upsert: true },
    )
    await db.collection("admin_activity").insertOne({
      actor_id: admin._id,
      actor_role: "admin",
      action: "welcome_benefit_settings_updated",
      target_type: "welcome_benefit_settings",
      target_id: "default",
      after: settings,
      created_at: now,
    })
    return NextResponse.json({ ...DEFAULT_SETTINGS, ...settings })
  } catch {
    return NextResponse.json({ error: "Unable to save welcome benefit settings." }, { status: 500 })
  }
}
