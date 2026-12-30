import { describe, expect, it } from "vitest"
import { ObjectId } from "mongodb"
import { sanitizeAuditValue } from "./admin-audit"
import { BulkItemError, MAX_BULK_ITEMS, parseBulkRequest, runBulk } from "./admin-bulk"

describe("sanitizeAuditValue", () => {
  it("redacts sensitive keys at any depth", () => {
    const result = sanitizeAuditValue({
      name: "A",
      password: "x",
      nested: { otp_code: "123456", api_key: "k", fine: 1 },
    }) as Record<string, any>
    expect(result.password).toBe("[redacted]")
    expect(result.nested.otp_code).toBe("[redacted]")
    expect(result.nested.api_key).toBe("[redacted]")
    expect(result.nested.fine).toBe(1)
    expect(result.name).toBe("A")
  })

  it("stringifies ObjectIds, trims long strings and arrays", () => {
    const id = new ObjectId()
    expect(sanitizeAuditValue(id)).toBe(id.toString())
    expect((sanitizeAuditValue("a".repeat(900)) as string).length).toBeLessThan(510)
    expect((sanitizeAuditValue(Array.from({ length: 80 }, (_, i) => i)) as unknown[]).length).toBe(50)
  })

  it("returns null for missing values", () => {
    expect(sanitizeAuditValue(undefined)).toBeNull()
  })
})

describe("parseBulkRequest", () => {
  const a = new ObjectId().toString()
  const b = new ObjectId().toString()

  it("requires explicit confirmation", () => {
    expect(parseBulkRequest({ ids: [a] }).ok).toBe(false)
    expect(parseBulkRequest({ ids: [a], confirm: "true" }).ok).toBe(false)
  })

  it("rejects an empty or missing selection", () => {
    expect(parseBulkRequest({ ids: [], confirm: true }).ok).toBe(false)
    expect(parseBulkRequest({ confirm: true }).ok).toBe(false)
    expect(parseBulkRequest(null).ok).toBe(false)
  })

  it("rejects invalid ids and oversized batches", () => {
    expect(parseBulkRequest({ ids: [a, "nope"], confirm: true }).ok).toBe(false)
    expect(parseBulkRequest({ ids: [{ $ne: null }], confirm: true }).ok).toBe(false)
    const many = Array.from({ length: MAX_BULK_ITEMS + 1 }, () => new ObjectId().toString())
    expect(parseBulkRequest({ ids: many, confirm: true }).ok).toBe(false)
  })

  it("de-duplicates valid ids", () => {
    const result = parseBulkRequest({ ids: [a, b, a], confirm: true })
    expect(result).toEqual({ ok: true, ids: [a, b] })
  })
})

describe("runBulk", () => {
  it("reports partial success and keeps going after a failure", async () => {
    const summary = await runBulk(["1", "2", "3"], async (id) => {
      if (id === "2") throw new BulkItemError("Already reviewed.")
      if (id === "3") throw new Error("database exploded")
    })
    expect(summary.total).toBe(3)
    expect(summary.succeeded).toBe(1)
    expect(summary.failed).toBe(2)
    expect(summary.results[1]).toEqual({ id: "2", ok: false, message: "Already reviewed." })
    expect(summary.results[2].message).toBe("Could not process this record.")
  })
})
