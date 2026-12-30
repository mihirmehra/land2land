import { NextResponse, type NextRequest } from "next/server"
import { ObjectId } from "mongodb"
import { requireAdminApi } from "@/lib/api-auth"
import { getDatabase } from "@/lib/mongodb"
import { newCorrelationId, recordAdminAudit } from "@/lib/admin-audit"
import { BulkItemError, parseBulkRequest, runBulk } from "@/lib/admin-bulk"
import { PATCH as reviewRedemption } from "../route"

export const dynamic = "force-dynamic"

// Reuses the single-redemption handler so points, credits and per-item rules stay in one place.
export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdminApi("credits.adjust")
    if (!auth.ok) return auth.response
    const user = auth.user

    const body = await req.json().catch(() => null)
    const parsed = parseBulkRequest(body)
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })

    const action = body.action
    if (action !== "approve" && action !== "reject") {
      return NextResponse.json({ error: "Choose approve or reject." }, { status: 400 })
    }
    const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 1000) : ""
    if (action === "reject" && !reason) {
      return NextResponse.json({ error: "A rejection reason is required." }, { status: 400 })
    }

    const db = await getDatabase()
    const correlationId = newCorrelationId()
    const actorId = new ObjectId(String(user._id))

    const summary = await runBulk(parsed.ids, async (id) => {
      const response = await reviewRedemption(
        new Request(req.url, {
          method: "PATCH",
          headers: req.headers,
          body: JSON.stringify({ id, action, reason }),
        }),
      )
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}))
        throw new BulkItemError(typeof payload.error === "string" ? payload.error : "Could not process this request.")
      }
      await recordAdminAudit(db, {
        actorId,
        action: `reward_redemption.bulk_${action}`,
        entityType: "reward_redemption",
        entityId: id,
        reason,
        correlationId,
      })
    })

    return NextResponse.json({ ...summary, correlation_id: correlationId })
  } catch (error) {
    console.error("[v0] Bulk redemption review failed:", error)
    return NextResponse.json({ error: "Failed to process the bulk review." }, { status: 500 })
  }
}
