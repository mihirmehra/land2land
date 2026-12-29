import { describe, expect, it } from "vitest"
import { isPublicListing, matchesSavedSearch, normalizeSavedSearchFilters, normalizeSearchName } from "./saved-searches"

describe("normalizeSavedSearchFilters", () => {
  it("keeps known filters and drops unknown keys", () => {
    const result = normalizeSavedSearchFilters({ city: " Jaipur ", evil: "x", road_access: "true", property_type: ["Plot", "Plot", "Farm"] })
    expect(result).toEqual({ ok: true, filters: { city: "Jaipur", road_access: true, property_type: ["Plot", "Farm"] } })
  })

  it("rejects empty and inverted ranges", () => {
    expect(normalizeSavedSearchFilters({}).ok).toBe(false)
    expect(normalizeSavedSearchFilters({ minPrice: 500, maxPrice: 100 }).ok).toBe(false)
    expect(normalizeSavedSearchFilters({ minPrice: -1 }).ok).toBe(false)
    expect(normalizeSavedSearchFilters("nope").ok).toBe(false)
  })
})

describe("normalizeSearchName", () => {
  it("trims, collapses whitespace and bounds length", () => {
    expect(normalizeSearchName("  My   plots ")).toBe("My plots")
    expect(normalizeSearchName("")).toBeNull()
    expect(normalizeSearchName("x".repeat(81))).toBeNull()
    expect(normalizeSearchName(5)).toBeNull()
  })
})

describe("matchesSavedSearch", () => {
  const listing = { city: "Jaipur", state: "Rajasthan", property_type: "Plot", lowest_price: 2_000_000, max_price: 3_000_000, road_access: true }

  it("matches on location, type and budget", () => {
    expect(matchesSavedSearch({ city: "jaipur", property_type: ["plot"], maxPrice: 2_500_000 }, listing)).toBe(true)
  })

  it("fails when any filter fails", () => {
    expect(matchesSavedSearch({ city: "Delhi" }, listing)).toBe(false)
    expect(matchesSavedSearch({ minPrice: 2_500_000 }, listing)).toBe(false)
    expect(matchesSavedSearch({ maxPrice: 1_000_000 }, listing)).toBe(false)
    expect(matchesSavedSearch({ water_available: true }, listing)).toBe(false)
  })

  it("does not match price filters when the listing has no price", () => {
    expect(matchesSavedSearch({ minPrice: 1 }, { city: "Jaipur" })).toBe(false)
  })
})

describe("isPublicListing", () => {
  it("requires active and approved, treating legacy listings as approved", () => {
    expect(isPublicListing({ status: "active", review_status: "approved" })).toBe(true)
    expect(isPublicListing({})).toBe(true)
    expect(isPublicListing({ review_status: "pending" })).toBe(false)
    expect(isPublicListing({ status: "sold" })).toBe(false)
  })
})
