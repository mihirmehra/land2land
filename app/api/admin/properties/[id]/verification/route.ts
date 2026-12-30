import { NextResponse, type NextRequest } from "next/server"
import { ObjectId } from "mongodb"
import { requireAdminApi } from "@/lib/api-auth"
import { getDatabase } from "@/lib/mongodb"
import { newCorrelationId, recordAdminAudit } from "@/lib/admin-audit"
import {
  effectiveVerificationLevel,
  isVerificationLevel,
  planVerificationChange,
  type VerifiableListing,
} from "@/lib/land-records"
import { SITE_VISITS_COLLECTION } from "@/lib/site-visits"

export const dynamic = "force-dynamic"

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireAdminApi("properties.review")
    if (!auth.ok) return auth.response

    const { id } = await params
    if (!ObjectId.isValid(id) || id.length !== 24) return NextResponse.json({ error: "Invalid listing id." }, { status: 400 })

    const body = await req.json().catch(() => null)
    if (!body || typeof body !== "object" || !isVerificationLevel(body.level)) {
      return NextResponse.json({ error: "Choose a valid verification level." }, { status: 400 })
    }

    const db = await getDatabase()
    const listing = await db.collection("listings").findOne({ _id: new ObjectId(id) })
    if (!listing) return NextResponse.json({ error: "Listing not found." }, { status: 404 })

    const completedVisit = await db
      .collection(SITE_VISITS_COLLECTION)
      .findOne({ property_id: { $in: [id, new ObjectId(id)] }, status: "completed" }, { projection: { _id: 1 } })

    const verifiable = listing as unknown as VerifiableListing
    const adminId = String(auth.user._id)
    const plan = planVerificationChange({
      listing: verifiable,
      target: body.level,
      adminId,
      note: body.note,
      hasCompletedVisit: Boolean(completedVisit),
    })
    if (!plan.ok) return NextResponse.json({ error: plan.error }, { status: 422 })

    const before = effectiveVerificationLevel(verifiable)
    await db
      .collection("listings")
      .updateOne({ _id: listing._id }, { $set: { verification: plan.next, updated_at: new Date() } })

    await recordAdminAudit(db, {
      actorId: new ObjectId(adminId),
      action: "listing.verification_changed",
      entityType: "listing",
      entityId: id,
      reason: typeof body.note === "string" ? body.note : undefined,
      before: { level: before },
      after: { level: plan.next.level },
      correlationId: newCorrelationId(),
    })

    return NextResponse.json({ success: true, level: plan.next.level })
  } catch (error) {
    console.error("[v0] Listing verification change failed:", error)
    return NextResponse.json({ error: "Failed to update verification." }, { status: 500 })
  }
}
