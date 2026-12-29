import { ObjectId } from "mongodb"
import { getDatabase } from "@/lib/mongodb"
import { creditAutomaticRewardsForEvent, seedAutomaticRewardTasks } from "@/lib/automatic-rewards"
import { createUserNotification } from "@/lib/notifications"
import { dispatchSavedSearchAlerts } from "@/lib/saved-searches"
import type { reviewListingWithQuota } from "@/lib/agent-subscriptions"

type ReviewResult = Awaited<ReturnType<typeof reviewListingWithQuota>>

/**
 * Follow-up work after a listing review commits: reward credit and owner notification.
 * Shared by single and bulk review so both behave identically.
 */
export async function applyListingReviewEffects(input: {
  result: ReviewResult
  action: "approve" | "reject"
  notes: string
  listingId: string
  adminId: Parameters<typeof seedAutomaticRewardTasks>[1]
}) {
  const { result, action, notes, listingId, adminId } = input
  if (result.alreadyReviewed) return
  const associateId = result.property?.associate
  if (typeof associateId !== "string" || !ObjectId.isValid(associateId)) return

  const db = await getDatabase()
  if (action === "approve") {
    await seedAutomaticRewardTasks(db, adminId)
    await creditAutomaticRewardsForEvent(new ObjectId(associateId), "listing_approved")
    try {
      await dispatchSavedSearchAlerts(listingId)
    } catch (alertError) {
      console.error("[v0] Could not dispatch saved search alerts:", alertError)
    }
  }
  try {
    const listingName = result.property?.property_name || "your property"
    const reviewedAt = result.property?.reviewed_at || new Date().toISOString()
    await createUserNotification(db, associateId, {
      eventId: `${listingId}:${action}:${String(reviewedAt)}`,
      type: "listing_reviewed",
      title: action === "approve" ? "Property approved" : "Changes requested",
      description:
        action === "approve"
          ? `${listingName} has been approved for listing.`
          : `${listingName} was not approved. ${notes}`,
      href: `/associate/properties/${listingId}/edit`,
    })
  } catch (notificationError) {
    console.error("[v0] Could not create listing review notification:", notificationError)
  }
}
