import { NextResponse, type NextRequest } from "next/server"
import { getDatabase } from "@/lib/mongodb"
import { enforceRateLimit, RATE_LIMIT_PRESETS } from "@/lib/rate-limit"
import { listAvailableSlots } from "@/lib/site-visits"

export const dynamic = "force-dynamic"

const NO_STORE = { "Cache-Control": "no-store" }

// Public: returns only which slots are free, never who booked them.
export async function GET(request: NextRequest) {
  try {
    const limited = await enforceRateLimit(request, RATE_LIMIT_PRESETS.siteVisits)
    if (limited) return limited

    const propertyId = request.nextUrl.searchParams.get("propertyId") ?? ""
    const date = request.nextUrl.searchParams.get("date") ?? ""
    if (!propertyId || !date) {
      return NextResponse.json({ error: "propertyId and date are required" }, { status: 400, headers: NO_STORE })
    }

    const db = await getDatabase()
    const slots = await listAvailableSlots(db, propertyId, date)
    if (!slots) return NextResponse.json({ error: "Invalid date" }, { status: 400, headers: NO_STORE })
    return NextResponse.json({ slots }, { headers: NO_STORE })
  } catch (error) {
    console.error("[Site Visits API] slots error:", error)
    return NextResponse.json({ error: "Failed to load slots" }, { status: 500, headers: NO_STORE })
  }
}
