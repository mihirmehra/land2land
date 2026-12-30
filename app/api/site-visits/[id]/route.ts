import { ObjectId } from "mongodb"
import { NextResponse, type NextRequest } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { getDatabase } from "@/lib/mongodb"
import { enforceRateLimit, RATE_LIMIT_PRESETS } from "@/lib/rate-limit"
import {
  applyVisitAction,
  ASSOCIATE_VISIBLE_STATUSES,
  getSiteVisitCollection,
  isParticipantAction,
  validateVisitSlot,
  type VisitActor,
} from "@/lib/site-visits"

export const dynamic = "force-dynamic"

const NO_STORE = { "Cache-Control": "no-store" }

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await getCurrentUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE })
    const userId = user._id.toString()

    const limited = await enforceRateLimit(request, RATE_LIMIT_PRESETS.siteVisits, { identifier: userId })
    if (limited) return limited

    const { id } = await params
    if (!ObjectId.isValid(id)) return NextResponse.json({ error: "Visit not found" }, { status: 404, headers: NO_STORE })

    const body = await request.json().catch(() => null)
    if (!body || typeof body !== "object" || !isParticipantAction(body.action)) {
      return NextResponse.json({ error: "Invalid action" }, { status: 400, headers: NO_STORE })
    }

    const db = await getDatabase()
    const visit = await getSiteVisitCollection(db).findOne({ _id: new ObjectId(id) })

    // Same response for missing and not-yours, so visit ids cannot be probed.
    let actor: VisitActor | null = null
    if (visit && visit.buyer_id === userId) actor = "buyer"
    else if (
      visit &&
      visit.associate_id &&
      visit.associate_id === userId &&
      ASSOCIATE_VISIBLE_STATUSES.includes(visit.status)
    ) {
      // Requests still awaiting admin review (or declined) are invisible to the associate.
      actor = "associate"
    }
    if (!visit || !actor) return NextResponse.json({ error: "Visit not found" }, { status: 404, headers: NO_STORE })

    let slot: { scheduledAt: Date } | undefined
    if (body.action === "propose") {
      const validated = validateVisitSlot(body.date, body.slot)
      if (!validated.ok) return NextResponse.json({ error: validated.error }, { status: 400, headers: NO_STORE })
      slot = { scheduledAt: validated.scheduledAt }
    }

    const result = await applyVisitAction(db, visit, body.action, actor, slot)
    if (!result.ok) {
      const status = result.code === "invalid" ? 400 : 409
      return NextResponse.json({ error: result.error, code: result.code }, { status, headers: NO_STORE })
    }

    const { _id, history: _history, ...rest } = result.visit
    return NextResponse.json({ visit: { ...rest, id: _id.toString() } }, { headers: NO_STORE })
  } catch (error) {
    console.error("[Site Visits API] PATCH error:", error)
    return NextResponse.json({ error: "Failed to update visit" }, { status: 500, headers: NO_STORE })
  }
}
