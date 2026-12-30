import { NextResponse, type NextRequest } from "next/server"
import { ObjectId } from "mongodb"
import { requireAdminApi } from "@/lib/api-auth"
import { getDatabase } from "@/lib/mongodb"
import { recordAdminAudit } from "@/lib/admin-audit"
import { ADMIN_PERMISSIONS, ADMIN_ROLES, ADMIN_ROLE_LABELS, ROLE_PERMISSIONS, resolveAdminRole, validateRoleChange } from "@/lib/admin-permissions"

export const dynamic = "force-dynamic"

// GET the role catalogue used by the role editor.
export async function GET() {
  const auth = await requireAdminApi("roles.manage")
  if (!auth.ok) return auth.response
  return NextResponse.json({
    roles: ADMIN_ROLES.map((role) => ({ role, label: ADMIN_ROLE_LABELS[role], permissions: ROLE_PERMISSIONS[role] })),
    permissions: ADMIN_PERMISSIONS,
  })
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireAdminApi("roles.manage")
    if (!auth.ok) return auth.response
    const actor = auth.user

    const { id } = await params
    if (id.length !== 24 || !ObjectId.isValid(id)) {
      return NextResponse.json({ error: "Invalid user ID." }, { status: 400 })
    }

    const body = await req.json().catch(() => ({}))
    const validation = validateRoleChange({ ...actor, id: String(actor._id) }, id, {
      role: body.role,
      permissions: body.permissions,
    })
    if (!validation.ok) return NextResponse.json({ error: validation.error }, { status: validation.status })

    const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 1000) : ""
    if (!reason) return NextResponse.json({ error: "Provide a reason for this role change." }, { status: 400 })

    const db = await getDatabase()
    const target = await db.collection("users").findOne({ _id: new ObjectId(id), user_type: "admin" })
    if (!target) return NextResponse.json({ error: "Admin account not found." }, { status: 404 })

    const currentRole = resolveAdminRole({ user_type: "admin", admin_role: target.admin_role })
    if (currentRole === "super_admin" && validation.role !== "super_admin") {
      const otherSuperAdmins = await db.collection("users").countDocuments({
        user_type: "admin",
        _id: { $ne: target._id },
        $or: [{ admin_role: "super_admin" }, { admin_role: { $exists: false } }, { admin_role: null }],
      })
      if (otherSuperAdmins === 0) {
        return NextResponse.json({ error: "At least one Super Admin must remain." }, { status: 409 })
      }
    }

    await db.collection("users").updateOne(
      { _id: target._id },
      { $set: { admin_role: validation.role, admin_permissions: validation.permissions, updated_at: new Date() } },
    )

    await recordAdminAudit(db, {
      actorId: new ObjectId(String(actor._id)),
      action: "admin.role_changed",
      entityType: "admin_user",
      entityId: id,
      reason,
      before: { role: currentRole, permissions: Array.isArray(target.admin_permissions) ? target.admin_permissions : [] },
      after: { role: validation.role, permissions: validation.permissions },
      required: true,
    })

    return NextResponse.json({ success: true, role: validation.role, permissions: validation.permissions })
  } catch (error) {
    console.error("[v0] Failed to change admin role:", error)
    return NextResponse.json({ error: "Failed to change the admin role." }, { status: 500 })
  }
}
