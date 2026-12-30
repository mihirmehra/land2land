import { NextResponse, type NextRequest } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { isValidPropertyId, listFavoriteIds, removeFavorite } from "@/lib/favorites"
import { enforceRateLimit, RATE_LIMIT_PRESETS } from "@/lib/rate-limit"

export const dynamic = "force-dynamic"

const NO_STORE = { "Cache-Control": "no-store" }

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ propertyId: string }> }) {
  try {
    const user = await getCurrentUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE })

    const { propertyId } = await params
    if (!isValidPropertyId(propertyId)) {
      return NextResponse.json({ error: "Invalid property id" }, { status: 400, headers: NO_STORE })
    }

    const userId = user._id.toString()
    const limited = await enforceRateLimit(request, RATE_LIMIT_PRESETS.favorites, { identifier: userId })
    if (limited) return limited

    // Scoped by the session's user id, so one buyer can never remove another buyer's favourite.
    const removed = await removeFavorite(userId, propertyId)
    return NextResponse.json({ removed, ids: await listFavoriteIds(userId) }, { headers: NO_STORE })
  } catch (error) {
    console.error("[Favorites API] DELETE error:", error)
    return NextResponse.json({ error: "Failed to remove favorite" }, { status: 500, headers: NO_STORE })
  }
}
