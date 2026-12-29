import { NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { getDatabase } from "@/lib/mongodb"
import { getAgentRewardOverview } from "@/lib/reward-system"

export const dynamic = "force-dynamic"

export async function GET() {
  const user = await getCurrentUser()
  if (!user || user.user_type !== "associate") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const db = await getDatabase()
    const ownerFilter = { associate: { $in: [user._id, user._id.toString()] } }
    const leadFilter = { $or: [{ assigned_to: String(user._id) }, { property_owner_id: String(user._id) }] }

    const [statusCounts, listingIds, totalLeads, newLeads, rewards] = await Promise.all([
      db
        .collection("listings")
        .aggregate<{ _id: string; count: number }>([
          { $match: { ...ownerFilter, status: { $in: ["active", "sold"] } } },
          { $group: { _id: "$status", count: { $sum: 1 } } },
        ])
        .toArray(),
      db.collection("listings").find(ownerFilter).project({ _id: 1 }).toArray(),
      db.collection("leads").countDocuments(leadFilter),
      db.collection("leads").countDocuments({ ...leadFilter, status: "new" }),
      getAgentRewardOverview(db, user._id),
    ])

    const propertyIds = listingIds.map((listing) => listing._id.toString())
    const [reviewSummary] = propertyIds.length
      ? await db
          .collection("reviews")
          .aggregate<{ count: number; average: number }>([
            { $match: { property: { $in: propertyIds } } },
            {
              $group: {
                _id: null,
                count: { $sum: 1 },
                average: { $avg: { $ifNull: ["$overall_rating", { $ifNull: ["$rating", 0] }] } },
              },
            },
          ])
          .toArray()
      : []

    const countFor = (status: string) => statusCounts.find((row) => row._id === status)?.count ?? 0

    return NextResponse.json({
      username: user.username,
      active: countFor("active"),
      sold: countFor("sold"),
      reviews: reviewSummary?.count ?? 0,
      rating: Number((reviewSummary?.average ?? 0).toFixed(1)),
      totalLeads,
      newLeads,
      points: Number(rewards.account?.available_points || 0),
      pointsThisMonth: Number(rewards.points_earned_this_month || 0),
      pendingTasks: rewards.submissions.filter((submission) => submission.status === "pending").length,
      availableTasks: rewards.tasks.length,
    })
  } catch {
    return NextResponse.json({ error: "Failed to load dashboard." }, { status: 500 })
  }
}
