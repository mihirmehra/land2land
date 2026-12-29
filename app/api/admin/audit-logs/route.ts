import { NextResponse, type NextRequest } from "next/server"
import { ObjectId } from "mongodb"
import { requireAdminApi } from "@/lib/api-auth"
import { getDatabase } from "@/lib/mongodb"
import { sanitizeAuditValue } from "@/lib/admin-audit"

export const dynamic = "force-dynamic"

const MAX_PAGE = 20
const MAX_LIMIT = 100

function cleanText(value: string | null, max = 100) {
  const trimmed = (value ?? "").trim().slice(0, max)
  return trimmed || undefined
}

function parseDate(value: string | null) {
  if (!value) return undefined
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? undefined : date
}

// Reads the shared admin_activity_logs collection plus the older admin_activity records.
export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdminApi("audit.view")
    if (!auth.ok) return auth.response

    const params = req.nextUrl.searchParams
    const page = Math.min(Math.max(Number.parseInt(params.get("page") || "1", 10) || 1, 1), MAX_PAGE)
    const limit = Math.min(Math.max(Number.parseInt(params.get("limit") || "25", 10) || 25, 1), MAX_LIMIT)
    const action = cleanText(params.get("action"))
    const entityType = cleanText(params.get("entity_type"))
    const correlationId = cleanText(params.get("correlation_id"), 64)
    const actorParam = cleanText(params.get("actor_id"), 24)
    const from = parseDate(params.get("from"))
    const to = parseDate(params.get("to"))

    if (actorParam && !ObjectId.isValid(actorParam)) {
      return NextResponse.json({ error: "Invalid actor ID." }, { status: 400 })
    }

    const created: Record<string, Date> = {}
    if (from) created.$gte = from
    if (to) created.$lte = to
    const actorFilter = actorParam ? { $in: [new ObjectId(actorParam), actorParam] } : undefined

    const logsFilter: Record<string, unknown> = {}
    const legacyFilter: Record<string, unknown> = {}
    if (action) {
      logsFilter.action = action
      legacyFilter.action = action
    }
    if (entityType) {
      logsFilter.entity_type = entityType
      legacyFilter.target_type = entityType
    }
    if (actorFilter) {
      logsFilter.actor_id = actorFilter
      legacyFilter.actor_id = actorFilter
    }
    if (Object.keys(created).length) {
      logsFilter.created_at = created
      legacyFilter.created_at = created
    }
    if (correlationId) logsFilter.correlation_id = correlationId

    const db = await getDatabase()
    const window = page * limit + 1
    const [logs, legacy] = await Promise.all([
      db.collection("admin_activity_logs").find(logsFilter).sort({ created_at: -1 }).limit(window).toArray(),
      correlationId
        ? Promise.resolve([])
        : db.collection("admin_activity").find(legacyFilter).sort({ created_at: -1 }).limit(window).toArray(),
    ])

    const merged = [
      ...logs.map((row) => ({
        id: String(row._id),
        actor_id: String(row.actor_id ?? ""),
        action: String(row.action ?? ""),
        entity_type: String(row.entity_type ?? ""),
        entity_id: String(row.entity_id ?? ""),
        reason: String(row.reason || row.note || ""),
        before: sanitizeAuditValue(row.before),
        after: sanitizeAuditValue(row.after),
        correlation_id: row.correlation_id ?? null,
        created_at: row.created_at,
      })),
      ...legacy.map((row) => ({
        id: String(row._id),
        actor_id: String(row.actor_id ?? ""),
        action: String(row.action ?? ""),
        entity_type: String(row.target_type ?? ""),
        entity_id: String(row.target_id ?? ""),
        reason: String(row.reason ?? ""),
        before: sanitizeAuditValue(row.before),
        after: sanitizeAuditValue(row.after),
        correlation_id: null,
        created_at: row.created_at,
      })),
    ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())

    const start = (page - 1) * limit
    const entries = merged.slice(start, start + limit)
    const hasMore = merged.length > start + limit

    const actorIds = [...new Set(entries.map((entry) => entry.actor_id).filter((id) => ObjectId.isValid(id)))]
    const actors = actorIds.length
      ? await db
          .collection("users")
          .find({ _id: { $in: actorIds.map((id) => new ObjectId(id)) } }, { projection: { name: 1, username: 1, email: 1 } })
          .toArray()
      : []
    const actorNames = new Map(actors.map((actor) => [String(actor._id), actor.name || actor.username || actor.email || "Admin"]))

    return NextResponse.json({
      entries: entries.map((entry) => ({ ...entry, actor_name: actorNames.get(entry.actor_id) ?? null })),
      page,
      limit,
      hasMore,
    })
  } catch (error) {
    console.error("[v0] Failed to load audit logs:", error)
    return NextResponse.json({ error: "Failed to load audit logs." }, { status: 500 })
  }
}
