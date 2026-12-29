import { ObjectId } from "mongodb"
import { NextResponse, type NextRequest } from "next/server"
import { requireAdminApi } from "@/lib/api-auth"
import { getDatabase } from "@/lib/mongodb"
import { applyVisitAction, getSiteVisitCollection, sanitizeRejectionReason } from "@/lib/site-visits"

export const dynamic = "force-dynamic"

const NO_STORE = { "Cache-Control": "no-store" }

// Admin decision on a new request: approve forwards it to the associate, reject closes it for the buyer.
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requireAdminApi("visits.manage")
    if (!auth.ok) return auth.response

    const { id } = await params
    if (!ObjectId.isValid(id)) return NextResponse.json({ error: "Visit not found" }, { status: 404, headers: NO_STORE })

    const body = await request.json().catch(() => null)
    const action = body && typeof body === "object" ? body.action : undefined
    if (action !== "approve" && action !== "reject") {
      return NextResponse.json({ error: "Invalid action" }, { status: 400, headers: NO_STORE })
    }

    const db = await getDatabase()
    const visit = await getSiteVisitCollection(db).findOne({ _id: new ObjectId(id) })
    if (!visit) return NextResponse.json({ error: "Visit not found" }, { status: 404, headers: NO_STORE })

    const result = await applyVisitAction(db, visit, action, "admin", undefined, new Date(), {
      adminId: auth.user._id.toString(),
      reason: action === "reject" ? sanitizeRejectionReason(body.reason) : undefined,
    })
    if (!result.ok) {
      const status = result.code === "invalid" ? 400 : 409
      return NextResponse.json({ error: result.error, code: result.code }, { status, headers: NO_STORE })
    }

    const { _id, history: _history, ...rest } = result.visit
    return NextResponse.json({ visit: { ...rest, id: _id.toString() } }, { headers: NO_STORE })
  } catch (error) {
    console.error("[Site Visits API] admin PATCH error:", error)
    return NextResponse.json({ error: "Failed to update visit" }, { status: 500, headers: NO_STORE })
  }
}
