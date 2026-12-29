import { ObjectId } from "mongodb"
import { NextResponse, type NextRequest } from "next/server"
import { getDatabase } from "@/lib/mongodb"
import { buildCompareRows, parseCompareIds, toComparable } from "@/lib/property-compare"
import { enforceRateLimit, RATE_LIMIT_PRESETS } from "@/lib/rate-limit"

export const dynamic = "force-dynamic"

const PUBLIC_LISTING_FILTER = {
  $and: [
    { $or: [{ status: "active" }, { status: "available" }, { status: { $exists: false } }] },
    { $or: [{ review_status: "approved" }, { review_status: { $exists: false } }, { review_status: null }] },
  ],
}

const PROJECTION = {
  property_name: 1,
  slug: 1,
  main_thumbnail: 1,
  property_type: 1,
  neighborhood: 1,
  city: 1,
  state: 1,
  lowest_price: 1,
  max_price: 1,
  area_value: 1,
  area_unit: 1,
  area_sqft: 1,
  ownership_type: 1,
  zoning: 1,
  facing: 1,
  road_access: 1,
  road_width: 1,
  water_available: 1,
  electricity_available: 1,
  corner_plot: 1,
  "documents.fard.url": 1,
  "documents.intkal.url": 1,
  "documents.girdawari.url": 1,
  "documents.shizra.url": 1,
}

export async function GET(request: NextRequest) {
  try {
    const limited = await enforceRateLimit(request, RATE_LIMIT_PRESETS.savedSearches)
    if (limited) return limited

    const ids = parseCompareIds(request.nextUrl.searchParams.get("ids"))
    if (ids.length === 0) return NextResponse.json({ properties: [], rows: [] })

    const db = await getDatabase()
    const docs = await db
      .collection("listings")
      .find({ _id: { $in: ids.map((id) => new ObjectId(id)) }, ...PUBLIC_LISTING_FILTER }, { projection: PROJECTION })
      .toArray()

    const byId = new Map(docs.map((doc) => [String(doc._id), doc]))
    const properties = ids.flatMap((id) => {
      const doc = byId.get(id)
      return doc ? [toComparable(doc as Record<string, unknown>)] : []
    })

    return NextResponse.json(
      { properties, rows: buildCompareRows(properties), unavailable: ids.length - properties.length },
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
    )
  } catch (error) {
    console.error("[Compare API] error:", error)
    return NextResponse.json({ error: "Failed to load comparison" }, { status: 500 })
  }
}
