import { NextResponse, type NextRequest } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { enforceRateLimit, RATE_LIMIT_PRESETS } from "@/lib/rate-limit"
import {
  createSavedSearch,
  listSavedSearches,
  MAX_SAVED_SEARCHES_PER_USER,
  normalizeSavedSearchFilters,
  normalizeSearchName,
} from "@/lib/saved-searches"

export const dynamic = "force-dynamic"

const NO_STORE = { "Cache-Control": "no-store" }

export async function GET() {
  try {
    const user = await getCurrentUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE })
    return NextResponse.json({ searches: await listSavedSearches(user._id.toString()) }, { headers: NO_STORE })
  } catch (error) {
    console.error("[Saved Searches API] GET error:", error)
    return NextResponse.json({ error: "Failed to load saved searches" }, { status: 500, headers: NO_STORE })
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE })
    const userId = user._id.toString()

    const limited = await enforceRateLimit(request, RATE_LIMIT_PRESETS.savedSearches, { identifier: userId })
    if (limited) return limited

    const body = await request.json().catch(() => null)
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400, headers: NO_STORE })
    }
    const name = normalizeSearchName(body.name)
    if (!name) return NextResponse.json({ error: "Name must be 1 to 80 characters" }, { status: 400, headers: NO_STORE })
    const filters = normalizeSavedSearchFilters(body.filters)
    if (!filters.ok) return NextResponse.json({ error: filters.error }, { status: 400, headers: NO_STORE })

    const result = await createSavedSearch(userId, {
      name,
      filters: filters.filters,
      alerts_enabled: body.alerts_enabled !== false,
    })
    if (!result.ok) {
      return NextResponse.json(
        { error: `You can save up to ${MAX_SAVED_SEARCHES_PER_USER} searches. Delete one to save another.` },
        { status: 409, headers: NO_STORE },
      )
    }
    return NextResponse.json({ search: result.search }, { status: 201, headers: NO_STORE })
  } catch (error) {
    console.error("[Saved Searches API] POST error:", error)
    return NextResponse.json({ error: "Failed to save search" }, { status: 500, headers: NO_STORE })
  }
}
