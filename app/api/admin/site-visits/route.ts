import { ObjectId } from "mongodb"
import { NextResponse, type NextRequest } from "next/server"
import { requireAdminApi } from "@/lib/api-auth"
import { getDatabase } from "@/lib/mongodb"
import { getSiteVisitCollection, SITE_VISIT_STATUSES, type SiteVisitStatus } from "@/lib/site-visits"

export const dynamic = "force-dynamic"

const NO_STORE = { "Cache-Control": "no-store" }

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdminApi("visits.view")
    if (!auth.ok) return auth.response

    const status = request.nextUrl.searchParams.get("status")
    const filter =
      status && (SITE_VISIT_STATUSES as readonly string[]).includes(status) ? { status: status as SiteVisitStatus } : {}

    const db = await getDatabase()
    const collection = getSiteVisitCollection(db)
    const [visits, countRows] = await Promise.all([
      collection.find(filter).sort({ created_at: -1 }).limit(200).toArray(),
      collection.aggregate<{ _id: string; count: number }>([{ $group: { _id: "$status", count: { $sum: 1 } } }]).toArray(),
    ])

    const associateIds = [...new Set(visits.map((visit) => visit.associate_id).filter((id): id is string => !!id))]
      .filter((id) => ObjectId.isValid(id))
      .map((id) => new ObjectId(id))
    const associates = associateIds.length
      ? await db
          .collection("users")
          .find({ _id: { $in: associateIds } }, { projection: { username: 1, phone_number: 1 } })
          .toArray()
      : []
    const associateById = new Map(associates.map((user) => [user._id.toString(), user]))

    return NextResponse.json(
      {
        visits: visits.map(({ _id, history: _history, ...rest }) => {
          const associate = rest.associate_id ? associateById.get(rest.associate_id) : undefined
          return {
            ...rest,
            id: _id.toString(),
            associate_name: typeof associate?.username === "string" ? associate.username : undefined,
            associate_phone: typeof associate?.phone_number === "string" ? associate.phone_number : undefined,
          }
        }),
        counts: Object.fromEntries(countRows.map((row) => [row._id, row.count])),
      },
      { headers: NO_STORE },
    )
  } catch (error) {
    console.error("[Site Visits API] admin GET error:", error)
    return NextResponse.json({ error: "Failed to load visits" }, { status: 500, headers: NO_STORE })
  }
}
