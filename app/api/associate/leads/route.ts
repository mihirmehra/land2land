import { getDatabase } from "@/lib/mongodb"
import { getCurrentUser } from "@/lib/auth"
import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"
import {
  LEAD_PRIORITIES,
  LEAD_STATUSES,
  buildFollowUpFilter,
  clampInt,
  escapeRegex,
  isFollowUpBucket,
} from "@/lib/lead-followups"

// GET leads for associate (leads assigned to them OR leads on their properties)
export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user || (user.user_type !== "associate" && user.user_type !== "admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const page = clampInt(searchParams.get("page"), 1, 1, 10000)
    const limit = clampInt(searchParams.get("limit"), 20, 1, 50)
    const status = searchParams.get("status")
    const priority = searchParams.get("priority")
    const search = searchParams.get("search")?.trim().slice(0, 100)
    const filter_type = searchParams.get("filter_type")
    const followUp = searchParams.get("follow_up")

    const db = await getDatabase()
    const now = new Date()

    const ownership: Record<string, unknown> =
      filter_type === "assigned"
        ? { assigned_to: String(user._id) }
        : filter_type === "my_properties"
          ? { property_owner_id: String(user._id) }
          : { $or: [{ assigned_to: String(user._id) }, { property_owner_id: String(user._id) }] }

    const clauses: Record<string, unknown>[] = [ownership]

    if (status && (LEAD_STATUSES as readonly string[]).includes(status)) clauses.push({ status })
    if (priority && (LEAD_PRIORITIES as readonly string[]).includes(priority)) clauses.push({ priority })
    if (isFollowUpBucket(followUp)) clauses.push(buildFollowUpFilter(followUp, now))

    if (search) {
      const pattern = { $regex: escapeRegex(search), $options: "i" }
      clauses.push({
        $or: [{ name: pattern }, { email: pattern }, { phone: pattern }, { property_name: pattern }],
      })
    }

    const filter = { $and: clauses }
    const leadsCollection = db.collection("leads")

    // Follow-up tabs show the soonest-due lead first; everything else stays newest first.
    const sort: Record<string, 1 | -1> = isFollowUpBucket(followUp) ? { next_follow_up: 1 } : { created_at: -1 }

    const skip = (page - 1) * limit
    const total = await leadsCollection.countDocuments(filter)
    const leads = await leadsCollection.find(filter).sort(sort).skip(skip).limit(limit).toArray()

    const serializedLeads = leads.map((lead) => ({
      ...lead,
      _id: lead._id.toString(),
    }))

    const baseStatsFilter = { $or: [{ assigned_to: String(user._id) }, { property_owner_id: String(user._id) }] }
    const withBase = (extra: Record<string, unknown>) => ({ $and: [baseStatsFilter, extra] })

    const [
      totalCount,
      newCount,
      contacted,
      qualified,
      converted,
      lost,
      assignedToMe,
      fromMyProperties,
      overdue,
      today,
      upcoming,
    ] = await Promise.all([
      leadsCollection.countDocuments(baseStatsFilter),
      leadsCollection.countDocuments(withBase({ status: "new" })),
      leadsCollection.countDocuments(withBase({ status: "contacted" })),
      leadsCollection.countDocuments(withBase({ status: "qualified" })),
      leadsCollection.countDocuments(withBase({ status: "converted" })),
      leadsCollection.countDocuments(withBase({ status: "lost" })),
      leadsCollection.countDocuments({ assigned_to: String(user._id) }),
      leadsCollection.countDocuments({ property_owner_id: String(user._id) }),
      leadsCollection.countDocuments(withBase(buildFollowUpFilter("overdue", now))),
      leadsCollection.countDocuments(withBase(buildFollowUpFilter("today", now))),
      leadsCollection.countDocuments(withBase(buildFollowUpFilter("upcoming", now))),
    ])

    return NextResponse.json({
      leads: serializedLeads,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
      stats: {
        total: totalCount,
        new: newCount,
        contacted,
        qualified,
        converted,
        lost,
        assigned_to_me: assignedToMe,
        from_my_properties: fromMyProperties,
        overdue,
        today,
        upcoming,
      },
    })
  } catch (error) {
    console.error("[v0] Error fetching associate leads:", error)
    return NextResponse.json({ error: "Failed to fetch leads" }, { status: 500 })
  }
}
