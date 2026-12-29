import { NextResponse, type NextRequest } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { getDatabase } from "@/lib/mongodb"
import { enforceRateLimit, RATE_LIMIT_PRESETS } from "@/lib/rate-limit"
import {
  createSiteVisit,
  findVisitableListing,
  getSiteVisitCollection,
  sanitizeVisitNote,
  sanitizeVisitPhone,
  validateVisitSlot,
} from "@/lib/site-visits"

export const dynamic = "force-dynamic"

const NO_STORE = { "Cache-Control": "no-store" }

function serialize(visit: Record<string, unknown> & { _id: { toString(): string } }) {
  const { _id, history: _history, ...rest } = visit
  return { ...rest, id: _id.toString() }
}

export async function GET() {
  try {
    const user = await getCurrentUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE })

    const db = await getDatabase()
    const visits = await getSiteVisitCollection(db)
      .find({ buyer_id: user._id.toString() })
      .sort({ scheduled_at: -1 })
      .limit(100)
      .toArray()
    return NextResponse.json({ visits: visits.map((visit) => serialize(visit as never)) }, { headers: NO_STORE })
  } catch (error) {
    console.error("[Site Visits API] buyer GET error:", error)
    return NextResponse.json({ error: "Failed to load visits" }, { status: 500, headers: NO_STORE })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE })
    const userId = user._id.toString()

    const limited = await enforceRateLimit(request, RATE_LIMIT_PRESETS.siteVisits, { identifier: userId })
    if (limited) return limited

    const body = await request.json().catch(() => null)
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400, headers: NO_STORE })
    }

    const slot = validateVisitSlot(body.date, body.slot)
    if (!slot.ok) return NextResponse.json({ error: slot.error }, { status: 400, headers: NO_STORE })

    const db = await getDatabase()
    const listing = await findVisitableListing(db, typeof body.propertyId === "string" ? body.propertyId : "")
    if (!listing) return NextResponse.json({ error: "Property not found" }, { status: 404, headers: NO_STORE })
    if (listing.associateId && listing.associateId === userId) {
      return NextResponse.json({ error: "You cannot book a visit to your own listing." }, { status: 400, headers: NO_STORE })
    }

    const result = await createSiteVisit(db, {
      propertyId: listing.id,
      propertyName: listing.name,
      propertySlug: listing.slug,
      associateId: listing.associateId,
      buyerId: userId,
      buyerName: user.username,
      buyerPhone: sanitizeVisitPhone(body.phone) ?? sanitizeVisitPhone(user.phone_number),
      note: sanitizeVisitNote(body.note),
      scheduledAt: slot.scheduledAt,
    })

    if (!result.ok) {
      return NextResponse.json({ error: result.error, code: result.code }, { status: 409, headers: NO_STORE })
    }
    return NextResponse.json({ visit: serialize(result.visit as never) }, { status: 201, headers: NO_STORE })
  } catch (error) {
    console.error("[Site Visits API] buyer POST error:", error)
    return NextResponse.json({ error: "Failed to request visit" }, { status: 500, headers: NO_STORE })
  }
}
