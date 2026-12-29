import { ObjectId } from "mongodb"

export const MAX_BULK_ITEMS = 50

/** An error whose message is safe to show to the admin for a single record. */
export class BulkItemError extends Error {}

export type BulkIdsResult = { ok: true; ids: string[] } | { ok: false; error: string }

/**
 * Bulk actions must name every record explicitly and be confirmed, so a missing
 * or empty selection can never turn into an "everything" operation.
 */
export function parseBulkRequest(body: unknown, max = MAX_BULK_ITEMS): BulkIdsResult {
  const payload = (body && typeof body === "object" ? body : {}) as { ids?: unknown; confirm?: unknown }
  if (payload.confirm !== true) return { ok: false, error: "Confirm the bulk action before submitting." }
  if (!Array.isArray(payload.ids) || payload.ids.length === 0) {
    return { ok: false, error: "Select at least one record." }
  }
  const unique = [...new Set(payload.ids)]
  if (unique.length > max) return { ok: false, error: `You can process up to ${max} records at a time.` }
  const invalid = unique.some((id) => typeof id !== "string" || id.length !== 24 || !ObjectId.isValid(id))
  if (invalid) return { ok: false, error: "One or more selected records are invalid." }
  return { ok: true, ids: unique as string[] }
}

export interface BulkItemResult {
  id: string
  ok: boolean
  message?: string
}

export interface BulkSummary {
  total: number
  succeeded: number
  failed: number
  results: BulkItemResult[]
}

/** Processes records one at a time so a single failure never blocks or hides the rest. */
export async function runBulk(
  ids: string[],
  handler: (id: string) => Promise<string | void>,
): Promise<BulkSummary> {
  const results: BulkItemResult[] = []
  for (const id of ids) {
    try {
      const message = await handler(id)
      results.push({ id, ok: true, ...(message ? { message } : {}) })
    } catch (error) {
      const message = error instanceof BulkItemError ? error.message : "Could not process this record."
      if (!(error instanceof BulkItemError)) {
        console.error("[v0] Bulk item failed:", error instanceof Error ? error.message : "unknown error")
      }
      results.push({ id, ok: false, message })
    }
  }
  const succeeded = results.filter((result) => result.ok).length
  return { total: results.length, succeeded, failed: results.length - succeeded, results }
}
