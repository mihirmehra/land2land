import { NextResponse, type NextRequest } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { enforceRateLimit, RATE_LIMIT_PRESETS } from "@/lib/rate-limit"
import { deleteSavedSearch, normalizeSavedSearchFilters, normalizeSearchName, updateSavedSearch } from "@/lib/saved-searches"
import type { SavedSearchFilters } from "@/lib/saved-searches"

export const dynamic = "force-dynamic"

const NO_STORE = { "Cache-Control": "no-store" }

type Context = { params: Promise<{ id: string }> }

export async function PATCH(request: NextRequest, { params }: Context) {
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

    const changes: { name?: string; filters?: SavedSearchFilters; alerts_enabled?: boolean } = {}
    if (body.name !== undefined) {
      const name = normalizeSearchName(body.name)
      if (!name) return NextResponse.json({ error: "Name must be 1 to 80 characters" }, { status: 400, headers: NO_STORE })
      changes.name = name
    }
    if (body.filters !== undefined) {
      const filters = normalizeSavedSearchFilters(body.filters)
      if (!filters.ok) return NextResponse.json({ error: filters.error }, { status: 400, headers: NO_STORE })
      changes.filters = filters.filters
    }
    if (body.alerts_enabled !== undefined) {
      if (typeof body.alerts_enabled !== "boolean") {
        return NextResponse.json({ error: "alerts_enabled must be true or false" }, { status: 400, headers: NO_STORE })
      }
      changes.alerts_enabled = body.alerts_enabled
    }
    if (Object.keys(changes).length === 0) {
      return NextResponse.json({ error: "Nothing to update" }, { status: 400, headers: NO_STORE })
    }

    const { id } = await params
    const search = await updateSavedSearch(userId, id, changes)
    if (!search) return NextResponse.json({ error: "Saved search not found" }, { status: 404, headers: NO_STORE })
    return NextResponse.json({ search }, { headers: NO_STORE })
  } catch (error) {
    console.error("[Saved Searches API] PATCH error:", error)
    return NextResponse.json({ error: "Failed to update saved search" }, { status: 500, headers: NO_STORE })
  }
}

export async function DELETE(request: NextRequest, { params }: Context) {
  try {
    const user = await getCurrentUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE })
    const userId = user._id.toString()

    const limited = await enforceRateLimit(request, RATE_LIMIT_PRESETS.savedSearches, { identifier: userId })
    if (limited) return limited

    const { id } = await params
    const removed = await deleteSavedSearch(userId, id)
    if (!removed) return NextResponse.json({ error: "Saved search not found" }, { status: 404, headers: NO_STORE })
    return NextResponse.json({ ok: true }, { headers: NO_STORE })
  } catch (error) {
    console.error("[Saved Searches API] DELETE error:", error)
    return NextResponse.json({ error: "Failed to delete saved search" }, { status: 500, headers: NO_STORE })
  }
}
