import { describe, expect, it } from "vitest"
import {
  documentsFingerprint,
  effectiveVerificationLevel,
  parseLandRecords,
  planVerificationChange,
  publicVerification,
  sanitizePublicListing,
} from "./land-records"

const docs = { fard: { url: "https://files.example/fard.pdf" } }
const now = new Date("2026-12-29T10:00:00Z")

function plan(listing: Parameters<typeof planVerificationChange>[0]["listing"], target: Parameters<typeof planVerificationChange>[0]["target"], extra: { note?: string; visit?: boolean } = {}) {
  return planVerificationChange({ listing, target, adminId: "admin-1", note: extra.note, hasCompletedVisit: extra.visit ?? false, now })
}

describe("parseLandRecords", () => {
  it("keeps known fields and normalises whitespace", () => {
    const result = parseLandRecords({ khata_number: "  12 / 4  ", mutation_status: "pending", unexpected: "x" })
    expect(result).toEqual({
      ok: true,
      value: { khata_number: "12 / 4", mutation_status: "pending", other_identifiers: [] },
    })
  })

  it("rejects unknown mutation status, bad characters and long values", () => {
    expect(parseLandRecords({ mutation_status: "done" }).ok).toBe(false)
    expect(parseLandRecords({ khata_number: "<script>" }).ok).toBe(false)
    expect(parseLandRecords({ jamabandi_number: "1".repeat(61) }).ok).toBe(false)
    expect(parseLandRecords("nope").ok).toBe(false)
  })

  it("limits and validates other identifiers", () => {
    expect(parseLandRecords({ other_identifiers: [{ label: "Patwari", value: "P-9" }] }).ok).toBe(true)
    expect(parseLandRecords({ other_identifiers: [{ label: "Patwari" }] }).ok).toBe(false)
    expect(parseLandRecords({ other_identifiers: Array.from({ length: 6 }, () => ({ label: "a", value: "b" })) }).ok).toBe(false)
  })
})

describe("effectiveVerificationLevel", () => {
  it("is unverified without documents and submitted with them", () => {
    expect(effectiveVerificationLevel({})).toBe("unverified")
    expect(effectiveVerificationLevel({ documents: docs })).toBe("documents_submitted")
  })

  it("ignores a stored level when no documents remain", () => {
    expect(effectiveVerificationLevel({ verification: { level: "documents_reviewed", documents_fingerprint: "x" } })).toBe("unverified")
  })

  it("lapses a granted level when the uploaded files change", () => {
    const verification = { level: "documents_reviewed" as const, documents_fingerprint: documentsFingerprint(docs) }
    expect(effectiveVerificationLevel({ documents: docs, verification })).toBe("documents_reviewed")
    expect(effectiveVerificationLevel({ documents: { fard: { url: "https://files.example/other.pdf" } }, verification })).toBe("documents_submitted")
  })
})

describe("planVerificationChange", () => {
  it("requires documents before marking them reviewed", () => {
    expect(plan({}, "documents_reviewed").ok).toBe(false)
    const result = plan({ documents: docs }, "documents_reviewed")
    expect(result.ok && result.next.level).toBe("documents_reviewed")
  })

  it("does not allow skipping levels", () => {
    const result = plan({ documents: docs }, "site_visit_completed", { visit: true })
    expect(result.ok).toBe(false)
  })

  it("requires a completed site visit", () => {
    const listing = { documents: docs, verification: { level: "documents_reviewed" as const, documents_fingerprint: documentsFingerprint(docs) } }
    expect(plan(listing, "site_visit_completed", { visit: false }).ok).toBe(false)
    const result = plan(listing, "site_visit_completed", { visit: true })
    expect(result.ok && result.next.level).toBe("site_visit_completed")
  })

  it("requires a description of additional checks", () => {
    const listing = { documents: docs, verification: { level: "site_visit_completed" as const, documents_fingerprint: documentsFingerprint(docs) } }
    expect(plan(listing, "additional_checks_completed", { note: "ok" }).ok).toBe(false)
    expect(plan(listing, "additional_checks_completed", { note: "Cross-checked the Jamabandi with the tehsil record." }).ok).toBe(true)
  })

  it("requires a reason to lower a level and records history", () => {
    const listing = { documents: docs, verification: { level: "documents_reviewed" as const, documents_fingerprint: documentsFingerprint(docs) } }
    expect(plan(listing, "documents_submitted").ok).toBe(false)
    const result = plan(listing, "documents_submitted", { note: "Document found to be altered." })
    expect(result.ok && result.next.level).toBe("documents_submitted")
    expect(result.ok && result.next.history?.at(-1)?.by).toBe("admin-1")
  })
})

describe("public output", () => {
  const listing = {
    property_name: "Plot",
    documents: docs,
    land_records: { khata_number: "12" },
    review_notes: "internal",
    reviewed_by: "admin-1",
    verification: { level: "documents_reviewed" as const, documents_fingerprint: documentsFingerprint(docs), checked_at: now, checked_by: "admin-1" },
  }

  it("never includes documents, land record numbers or review notes", () => {
    const publicListing = sanitizePublicListing(listing)
    const serialized = JSON.stringify(publicListing)
    expect(serialized).not.toContain("files.example")
    expect(serialized).not.toContain("internal")
    expect(serialized).not.toContain("admin-1")
    expect(publicListing.documents_available).toBe(true)
    expect(publicListing.land_records_provided).toBe(true)
    expect(publicListing.verification.level).toBe("documents_reviewed")
  })

  it("always carries the disclaimer and never claims title", () => {
    const result = publicVerification(listing)
    expect(result.disclaimer).toMatch(/do not guarantee clear title/)
    expect(result.checked).not.toMatch(/clear title|dispute-free/i)
  })
})
