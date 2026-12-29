import { getDatabase } from "@/lib/mongodb"
import { requireAdminApi } from "@/lib/api-auth"
import { recordAdminAudit } from "@/lib/admin-audit"
import { NextResponse } from "next/server"
import { ObjectId } from "mongodb"
import type { NextRequest } from "next/server"

// POST assign lead to an associate
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminApi("leads.assign")
    if (!auth.ok) return auth.response
    const user = auth.user

    const { id } = await params
    const body = await request.json()
    const { associate_id } = body

    if (!associate_id) {
      return NextResponse.json({ error: "Associate ID is required" }, { status: 400 })
    }

    const db = await getDatabase()

    // Validate lead ID
    let leadObjectId: ObjectId
    try {
      leadObjectId = new ObjectId(id)
    } catch {
      return NextResponse.json({ error: "Invalid lead ID" }, { status: 400 })
    }

    // Validate associate ID and check if user is an associate
    let associateObjectId: ObjectId
    try {
      associateObjectId = new ObjectId(associate_id)
    } catch {
      return NextResponse.json({ error: "Invalid associate ID" }, { status: 400 })
    }

    const associate = await db.collection("users").findOne({ 
      _id: associateObjectId,
      user_type: "associate"
    })

    if (!associate) {
      return NextResponse.json({ error: "Associate not found" }, { status: 404 })
    }

    // Check if lead exists
    const lead = await db.collection("leads").findOne({ _id: leadObjectId })
    if (!lead) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 })
    }

    // Update lead with assignment
    const result = await db.collection("leads").updateOne(
      { _id: leadObjectId },
      { 
        $set: {
          assigned_to: associate_id,
          assigned_by: user._id,
          assigned_at: new Date(),
          updated_at: new Date(),
        }
      }
    )

    if (result.matchedCount === 0) {
      return NextResponse.json({ error: "Failed to assign lead" }, { status: 500 })
    }

    await recordAdminAudit(db, {
      actorId: new ObjectId(String(user._id)),
      action: "lead.assigned",
      entityType: "lead",
      entityId: id,
      before: { assigned_to: lead.assigned_to ?? null },
      after: { assigned_to: associate_id },
    })

    return NextResponse.json({ 
      success: true, 
      message: `Lead assigned to ${associate.username || associate.email}`,
      assigned_to: associate_id,
      assigned_at: new Date(),
    })
  } catch (error) {
    console.error("[v0] Error assigning lead:", error)
    return NextResponse.json({ error: "Failed to assign lead" }, { status: 500 })
  }
}

// DELETE unassign lead from associate
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAdminApi("leads.assign")
    if (!auth.ok) return auth.response
    const user = auth.user

    const { id } = await params
    const db = await getDatabase()

    let leadObjectId: ObjectId
    try {
      leadObjectId = new ObjectId(id)
    } catch {
      return NextResponse.json({ error: "Invalid lead ID" }, { status: 400 })
    }

    const existing = await db.collection("leads").findOne({ _id: leadObjectId }, { projection: { assigned_to: 1 } })
    const result = await db.collection("leads").updateOne(
      { _id: leadObjectId },
      { 
        $unset: {
          assigned_to: "",
          assigned_by: "",
          assigned_at: "",
        },
        $set: {
          updated_at: new Date(),
        }
      }
    )

    if (result.matchedCount === 0) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 })
    }

    await recordAdminAudit(db, {
      actorId: new ObjectId(String(user._id)),
      action: "lead.unassigned",
      entityType: "lead",
      entityId: id,
      before: { assigned_to: existing?.assigned_to ?? null },
      after: { assigned_to: null },
    })

    return NextResponse.json({ 
      success: true, 
      message: "Lead unassigned successfully",
    })
  } catch (error) {
    console.error("[v0] Error unassigning lead:", error)
    return NextResponse.json({ error: "Failed to unassign lead" }, { status: 500 })
  }
}
