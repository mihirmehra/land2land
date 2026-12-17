import { getDatabase } from "@/lib/mongodb"
import { NextResponse } from "next/server"

export const dynamic = "force-dynamic"

// Public endpoint: list registered associates for the "Find an Associate" page.
// Only non-sensitive fields are exposed (never email or password).
export async function GET() {
  try {
    const db = await getDatabase()
    const associates = await db
      .collection("users")
      .find({ user_type: "associate" })
      .project({
        _id: 1,
        username: 1,
        phone_number: 1,
        profile_picture: 1,
        is_verified: 1,
        created_at: 1,
        date_joined: 1,
      })
      .sort({ is_verified: -1, created_at: -1, date_joined: -1 })
      .toArray()

    const stats = await db
      .collection("listings")
      .aggregate([
        { $match: { associate: { $exists: true, $ne: null } } },
        {
          $group: {
            _id: { $toString: "$associate" },
            listings: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $eq: [{ $ifNull: ["$review_status", "approved"] }, "approved"] },
                      { $not: [{ $in: [{ $ifNull: ["$status", "available"] }, ["sold", "reserved"]] }] },
                      { $not: [{ $in: [{ $ifNull: ["$availability_status", "available"] }, ["sold", "reserved"]] }] },
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            sold: {
              $sum: { $cond: [{ $or: [{ $eq: ["$status", "sold"] }, { $eq: ["$availability_status", "sold"] }] }, 1, 0] },
            },
          },
        },
      ])
      .toArray()
    const statsById = new Map(stats.map((s) => [String(s._id), s]))

    const serialized = associates.map((a) => ({
      id: a._id.toString(),
      total_listings: statsById.get(a._id.toString())?.listings ?? 0,
      total_sold: statsById.get(a._id.toString())?.sold ?? 0,
      name: a.username || "Associate",
      phone: a.phone_number || null,
      profile_picture: a.profile_picture || null,
      verified: Boolean(a.is_verified),
      joined: a.created_at || a.date_joined || null,
    }))

    return NextResponse.json({ success: true, associates: serialized })
  } catch (error) {
    console.error("[v0] Error fetching associates:", error)
    return NextResponse.json({ success: false, associates: [], error: "Failed to fetch associates" }, { status: 500 })
  }
}
