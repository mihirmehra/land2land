import { randomUUID } from "node:crypto"
import { ObjectId, type ClientSession, type Db } from "mongodb"

const SENSITIVE_KEY = /pass(word)?|otp|token|secret|authorization|api_?key|cookie|signature/i
const MAX_STRING = 500
const MAX_ARRAY = 50
const MAX_DEPTH = 4

/**
 * Makes a value safe to persist in an audit entry: sensitive keys are redacted,
 * long strings and arrays are trimmed, and ObjectIds become strings.
 */
export function sanitizeAuditValue(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return null
  if (typeof value === "string") return value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}...` : value
  if (typeof value === "number" || typeof value === "boolean") return value
  if (value instanceof Date) return value
  if (value instanceof ObjectId) return value.toString()
  if (depth >= MAX_DEPTH) return "[truncated]"
  if (Array.isArray(value)) return value.slice(0, MAX_ARRAY).map((item) => sanitizeAuditValue(item, depth + 1))
  if (typeof value === "object") {
    const output: Record<string, unknown> = {}
    for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
      output[key] = SENSITIVE_KEY.test(key) ? "[redacted]" : sanitizeAuditValue(entry, depth + 1)
    }
    return output
  }
  return null
}

export function newCorrelationId() {
  return randomUUID()
}

export interface AdminAuditInput {
  actorId: ObjectId | string
  action: string
  entityType: string
  entityId: string | ObjectId
  reason?: string
  before?: unknown
  after?: unknown
  correlationId?: string
  session?: ClientSession
  /** Rethrow when the entry cannot be stored, for actions that must never go unrecorded. */
  required?: boolean
}

/** Appends to the shared admin_activity_logs collection. */
export async function recordAdminAudit(db: Db, input: AdminAuditInput): Promise<boolean> {
  const entry = {
    actor_id: typeof input.actorId === "string" && ObjectId.isValid(input.actorId) ? new ObjectId(input.actorId) : input.actorId,
    entity_type: input.entityType,
    entity_id: input.entityId.toString(),
    action: input.action,
    note: input.reason?.slice(0, 1000) ?? "",
    reason: input.reason?.slice(0, 1000) ?? "",
    before: sanitizeAuditValue(input.before),
    after: sanitizeAuditValue(input.after),
    correlation_id: input.correlationId ?? null,
    created_at: new Date(),
  }
  try {
    await db.collection("admin_activity_logs").insertOne(entry, input.session ? { session: input.session } : undefined)
    return true
  } catch (error) {
    console.error("[v0] Could not record admin audit entry:", error instanceof Error ? error.message : "unknown error")
    if (input.required) throw error
    return false
  }
}
