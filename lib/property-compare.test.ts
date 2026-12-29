import { describe, expect, it } from "vitest"
import { buildCompareRows, buildCompareUrl, NOT_AVAILABLE, parseCompareIds, toComparable } from "./property-compare"

const A = "a".repeat(24)
const B = "b".repeat(24)
const C = "c".repeat(24)
const D = "d".repeat(24)

describe("parseCompareIds", () => {
  it("keeps valid unique ids and caps at three", () => {
    expect(parseCompareIds(`${A},${A},bad,${B},${C},${D}`)).toEqual([A, B, C])
  })

  it("handles missing input", () => {
    expect(parseCompareIds(null)).toEqual([])
    expect(parseCompareIds(undefined)).toEqual([])
  })
})

describe("buildCompareUrl", () => {
  it("builds a shareable url", () => {
    expect(buildCompareUrl([A, B], "https://x.test")).toBe(`https://x.test/compare?ids=${A},${B}`)
    expect(buildCompareUrl([])).toBe("/compare")
  })
})

describe("toComparable and rows", () => {
  const full = toComparable({
    _id: A,
    property_name: "Green Plot",
    slug: "green-plot",
    city: "Jaipur",
    state: "Rajasthan",
    property_type: "agricultural_land",
    lowest_price: 2_000_000,
    max_price: 2_000_000,
    area_value: 4,
    area_unit: "bigha",
    road_access: true,
    road_width: 30,
    documents: { fard: { url: "https://private.example/fard.pdf" }, intkal: { url: "x" } },
  })
  const sparse = toComparable({ _id: B, property_name: "Bare" })

  it("never exposes document urls, only availability", () => {
    expect(JSON.stringify(full)).not.toContain("private.example")
    expect(full.documents).toEqual(["Fard", "Intkal"])
  })

  it("shows Not available instead of inventing values", () => {
    const rows = buildCompareRows([full, sparse])
    const byKey = Object.fromEntries(rows.map((row) => [row.key, row.values]))
    expect(byKey.price).toEqual(["₹20,00,000", NOT_AVAILABLE])
    expect(byKey.price_per_unit[0]).toBe("₹5,00,000 per bigha")
    expect(byKey.price_per_unit[1]).toBe(NOT_AVAILABLE)
    expect(byKey.road).toEqual(["Yes, 30 ft wide", NOT_AVAILABLE])
    expect(byKey.water).toEqual([NOT_AVAILABLE, NOT_AVAILABLE])
    expect(byKey.documents).toEqual(["Fard, Intkal", NOT_AVAILABLE])
  })
})
