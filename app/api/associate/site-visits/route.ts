import { NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { getDatabase } from "@/lib/mongodb"
import { ASSOCIATE_VISIBLE_STATUSES, getSiteVisitCollection } from "@/lib/site-visits"

export const dynamic = "force-dynamic"

const NO_STORE = { "Cache-Control": "no-store" }

export async function GET() {
  try {
    const user = await getCurrentUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE })
    if (user.user_type !== "associate") return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE })

    const db = await getDatabase()
    const visits = await getSiteVisitCollection(db)
      .find({ associate_id: user._id.toString(), status: { $in: [...ASSOCIATE_VISIBLE_STATUSES] } })
      .sort({ scheduled_at: -1 })
      .limit(200)
      .toArray()

    return NextResponse.json(
      {
        visits: visits.map(({ _id, history: _history, ...rest }) => ({ ...rest, id: _id.toString() })),
      },
      { headers: NO_STORE },
    )
  } catch (error) {
    console.error("[Site Visits API] associate GET error:", error)
    return NextResponse.json({ error: "Failed to load visits" }, { status: 500, headers: NO_STORE })
  }
}
