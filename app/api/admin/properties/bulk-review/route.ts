import { NextResponse, type NextRequest } from "next/server"
import { requireAdminApi } from "@/lib/api-auth"
import { getDatabase } from "@/lib/mongodb"
import { AgentSubscriptionError, parseObjectId, reviewListingWithQuota } from "@/lib/agent-subscriptions"
import { applyListingReviewEffects } from "@/lib/listing-review-effects"
import { newCorrelationId, recordAdminAudit } from "@/lib/admin-audit"
import { BulkItemError, parseBulkRequest, runBulk } from "@/lib/admin-bulk"

export const dynamic = "force-dynamic"

// Each listing is reviewed in its own transaction, so one failure never blocks the others.
export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdminApi("properties.review")
    if (!auth.ok) return auth.response
    const user = auth.user

    const body = await req.json().catch(() => null)
    const parsed = parseBulkRequest(body)
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })

    const action = body.action
    if (action !== "approve" && action !== "reject") {
      return NextResponse.json({ error: "Choose approve or reject." }, { status: 400 })
    }
    const sharedNote = typeof body.notes === "string" ? body.notes.trim().slice(0, 1000) : ""
    const reasons: Record<string, unknown> = body.reasons && typeof body.reasons === "object" ? body.reasons : {}

    const db = await getDatabase()
    const correlationId = newCorrelationId()
    const actorId = parseObjectId(user._id, "admin ID")

    const summary = await runBulk(parsed.ids, async (id) => {
      const individual = typeof reasons[id] === "string" ? (reasons[id] as string).trim().slice(0, 1000) : ""
      const notes = action === "reject" ? individual || sharedNote : sharedNote
      if (action === "reject" && !notes) throw new BulkItemError("A rejection reason is required.")

      try {
        const result = await reviewListingWithQuota({ listingId: id, action, notes, actorId })
        await applyListingReviewEffects({ result, action, notes, listingId: id, adminId: user._id })
        if (result.alreadyReviewed) return "Already reviewed."
        await recordAdminAudit(db, {
          actorId,
          action: `listing.bulk_${action}`,
          entityType: "listing",
          entityId: id,
          reason: notes,
          after: { review_status: action === "approve" ? "approved" : "rejected" },
          correlationId,
        })
      } catch (error) {
        if (error instanceof AgentSubscriptionError) throw new BulkItemError(error.message)
        throw error
      }
    })

    return NextResponse.json({ ...summary, correlation_id: correlationId })
  } catch (error) {
    console.error("[v0] Bulk property review failed:", error)
    return NextResponse.json({ error: "Failed to process the bulk review." }, { status: 500 })
  }
}
