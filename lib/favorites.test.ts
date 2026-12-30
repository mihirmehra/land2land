import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/mongodb", () => ({ getDatabase: vi.fn() }))

import { isValidPropertyId, MAX_MERGE_BATCH, normalizePropertyIds } from "./favorites"
import { sanitizeLocalFavorites, toggleLocalFavorite } from "./favorites-local"

const A = "a".repeat(24)
const B = "b".repeat(24)

describe("normalizePropertyIds", () => {
  it("keeps valid ids, lowercases them and removes duplicates", () => {
    expect(normalizePropertyIds([A, A.toUpperCase(), B])).toEqual([A, B])
  })

  it("drops malformed values and non-arrays", () => {
    expect(normalizePropertyIds(["nope", 12, null, { $ne: 1 }, A])).toEqual([A])
    expect(normalizePropertyIds("abc")).toEqual([])
    expect(normalizePropertyIds(undefined)).toEqual([])
  })

  it("caps the batch size", () => {
    const many = Array.from({ length: 300 }, (_, i) => i.toString(16).padStart(24, "0"))
    expect(normalizePropertyIds(many)).toHaveLength(MAX_MERGE_BATCH)
  })

  it("validates object ids", () => {
    expect(isValidPropertyId(A)).toBe(true)
    expect(isValidPropertyId("../etc")).toBe(false)
  })
})

describe("guest local favourites", () => {
  it("toggles on and off without duplicating", () => {
    const first = toggleLocalFavorite([], { _id: A })
    expect(first).toEqual({ saved: true, next: [{ _id: A }] })
    expect(toggleLocalFavorite(first.next, { _id: A })).toEqual({ saved: false, next: [] })
  })

  it("sanitizes corrupt stored data", () => {
    expect(sanitizeLocalFavorites([{ _id: A }, { _id: A }, { id: B }, null, "x"])).toEqual([{ _id: A }])
    expect(sanitizeLocalFavorites({})).toEqual([])
  })
})
