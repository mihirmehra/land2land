import { NextResponse, type NextRequest } from "next/server"
import { requireAdminApi } from "@/lib/api-auth"
import { getDatabase } from "@/lib/mongodb"
import { getSiteVisitCollection, SITE_VISIT_STATUSES, type SiteVisitStatus } from "@/lib/site-visits"

export const dynamic = "force-dynamic"

const NO_STORE = { "Cache-Control": "no-store" }

// View-only: admins can see visit status but cannot change a booking.
export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdminApi("visits.view")
    if (!auth.ok) return auth.response

    const status = request.nextUrl.searchParams.get("status")
    const filter =
      status && (SITE_VISIT_STATUSES as readonly string[]).includes(status) ? { status: status as SiteVisitStatus } : {}

    const db = await getDatabase()
    const visits = await getSiteVisitCollection(db).find(filter).sort({ scheduled_at: -1 }).limit(200).toArray()
    return NextResponse.json(
      { visits: visits.map(({ _id, history: _history, ...rest }) => ({ ...rest, id: _id.toString() })) },
      { headers: NO_STORE },
    )
  } catch (error) {
    console.error("[Site Visits API] admin GET error:", error)
    return NextResponse.json({ error: "Failed to load visits" }, { status: 500, headers: NO_STORE })
  }
}
