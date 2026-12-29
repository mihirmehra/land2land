import { NextResponse, type NextRequest } from "next/server"
import { ObjectId } from "mongodb"
import { requireAdminApi } from "@/lib/api-auth"
import { getDatabase } from "@/lib/mongodb"
import { newCorrelationId, recordAdminAudit } from "@/lib/admin-audit"
import { BulkItemError, parseBulkRequest, runBulk } from "@/lib/admin-bulk"

export const dynamic = "force-dynamic"

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdminApi("leads.assign")
    if (!auth.ok) return auth.response
    const user = auth.user

    const body = await req.json().catch(() => null)
    const parsed = parseBulkRequest(body)
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })

    const associateId = body.associate_id
    if (typeof associateId !== "string" || !ObjectId.isValid(associateId) || associateId.length !== 24) {
      return NextResponse.json({ error: "Choose a valid associate." }, { status: 400 })
    }

    const db = await getDatabase()
    const associate = await db.collection("users").findOne({ _id: new ObjectId(associateId), user_type: "associate" })
    if (!associate) return NextResponse.json({ error: "Associate not found." }, { status: 404 })

    const correlationId = newCorrelationId()
    const actorId = new ObjectId(String(user._id))

    const summary = await runBulk(parsed.ids, async (id) => {
      const lead = await db.collection("leads").findOne({ _id: new ObjectId(id) })
      if (!lead) throw new BulkItemError("Lead not found.")
      if (lead.assigned_to === associateId) return "Already assigned to this associate."

      const now = new Date()
      await db.collection("leads").updateOne(
        { _id: lead._id },
        { $set: { assigned_to: associateId, assigned_by: user._id, assigned_at: now, updated_at: now } },
      )
      await recordAdminAudit(db, {
        actorId,
        action: "lead.bulk_assigned",
        entityType: "lead",
        entityId: id,
        before: { assigned_to: lead.assigned_to ?? null },
        after: { assigned_to: associateId },
        correlationId,
      })
    })

    return NextResponse.json({ ...summary, correlation_id: correlationId })
  } catch (error) {
    console.error("[v0] Bulk lead assignment failed:", error)
    return NextResponse.json({ error: "Failed to process the bulk assignment." }, { status: 500 })
  }
}
