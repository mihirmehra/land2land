import { getCurrentUser } from "@/lib/auth"
import { requireAdminApi } from "@/lib/api-auth"
import { ObjectId } from "mongodb"
import { NextResponse, type NextRequest } from "next/server"
import {
  AgentSubscriptionError,
  parseObjectId,
  reviewListingWithQuota,
} from "@/lib/agent-subscriptions"
import { getDatabase } from "@/lib/mongodb"
import { creditAutomaticRewardsForEvent, seedAutomaticRewardTasks } from "@/lib/automatic-rewards"
import { createUserNotification } from "@/lib/notifications"

export const dynamic = "force-dynamic"
export const revalidate = 0

// Quota debit, approval state, and audit entry commit in one MongoDB transaction.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireAdminApi("properties.review")
    if (!auth.ok) return auth.response
    const user = auth.user

    const { id } = await params
    const body = await req.json().catch(() => ({}))
    const action = body.action
    const notes = typeof body.notes === "string" ? body.notes.trim() : ""

    if (action !== "approve" && action !== "reject") {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 })
    }
    if (action === "reject" && !notes) {
      return NextResponse.json({ error: "Please provide a reason so the owner knows what to fix." }, { status: 400 })
    }

    const result = await reviewListingWithQuota({
      listingId: id,
      action,
      notes,
      actorId: parseObjectId(user._id, "admin ID"),
    })
    const associateId = result.property?.associate
    if (action === "approve" && !result.alreadyReviewed && typeof associateId === "string" && ObjectId.isValid(associateId)) {
      const db = await getDatabase()
      await seedAutomaticRewardTasks(db, user._id)
      await creditAutomaticRewardsForEvent(new ObjectId(associateId), "listing_approved")
    }
    if (!result.alreadyReviewed && associateId && ObjectId.isValid(String(associateId))) {
      try {
        const db = await getDatabase()
        const listingName = result.property?.property_name || "your property"
        const reviewedAt = result.property?.reviewed_at || new Date().toISOString()
        await createUserNotification(db, String(associateId), {
          eventId: `${id}:${action}:${String(reviewedAt)}`,
          type: "listing_reviewed",
          title: action === "approve" ? "Property approved" : "Changes requested",
          description: action === "approve"
            ? `${listingName} has been approved for listing.`
            : `${listingName} was not approved. ${notes}`,
          href: `/associate/properties/${id}/edit`,
        })
      } catch (notificationError) {
        console.error("[v0] Could not create listing review notification:", notificationError)
      }
    }
    return NextResponse.json(result)
  } catch (error) {
    if (error instanceof AgentSubscriptionError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
    }
    console.error("[v0] Error reviewing property:", error)
    return NextResponse.json({ error: "Failed to review property" }, { status: 500 })
  }
}
