import { NextResponse, type NextRequest } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { addFavorites, listFavoriteIds, listFavoriteProperties, MAX_FAVORITES_PER_USER, MAX_MERGE_BATCH, normalizePropertyIds } from "@/lib/favorites"
import { enforceRateLimit, RATE_LIMIT_PRESETS } from "@/lib/rate-limit"

export const dynamic = "force-dynamic"

const NO_STORE = { "Cache-Control": "no-store" }

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE })

    const userId = user._id.toString()
    if (request.nextUrl.searchParams.get("include") === "properties") {
      const { ids, properties } = await listFavoriteProperties(userId)
      return NextResponse.json({ ids, properties }, { headers: NO_STORE })
    }
    return NextResponse.json({ ids: await listFavoriteIds(userId) }, { headers: NO_STORE })
  } catch (error) {
    console.error("[Favorites API] GET error:", error)
    return NextResponse.json({ error: "Failed to load favorites" }, { status: 500, headers: NO_STORE })
  }
}

// Accepts { property_id } for a single save or { property_ids: [...] } to merge a guest's local favourites.
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE })

    const userId = user._id.toString()
    const limited = await enforceRateLimit(request, RATE_LIMIT_PRESETS.favorites, { identifier: userId })
    if (limited) return limited

    const body = await request.json().catch(() => null)
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400, headers: NO_STORE })
    }

    const rawIds: unknown = Array.isArray(body.property_ids) ? body.property_ids : [body.property_id]
    const ids = normalizePropertyIds(rawIds, MAX_MERGE_BATCH)
    if (ids.length === 0) {
      return NextResponse.json({ error: "A valid property_id is required" }, { status: 400, headers: NO_STORE })
    }

    const result = await addFavorites(userId, ids)
    if (!result.ok) {
      return NextResponse.json(
        { error: `You can save up to ${MAX_FAVORITES_PER_USER} properties. Remove some to save more.` },
        { status: 409, headers: NO_STORE },
      )
    }
    return NextResponse.json({ added: result.added, skipped: result.skipped, ids: await listFavoriteIds(userId) }, { headers: NO_STORE })
  } catch (error) {
    console.error("[Favorites API] POST error:", error)
    return NextResponse.json({ error: "Failed to save favorite" }, { status: 500, headers: NO_STORE })
  }
}
