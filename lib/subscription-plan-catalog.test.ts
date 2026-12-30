import { describe, expect, it } from "vitest"
import {
  CATALOG_PLAN_CODES,
  formatListingAllowance,
  formatPlanPrice,
  formatPlanValidity,
  formatShowcaseAllowance,
  PLAN_CATALOG,
  planShowcaseCredits,
} from "./subscription-plan-catalog"

const byCode = Object.fromEntries(PLAN_CATALOG.map((plan) => [plan.plan_code, plan]))

describe("subscription plan catalog", () => {
  it("contains exactly the seven canonical plans in order", () => {
    expect(PLAN_CATALOG.map((plan) => plan.plan_code)).toEqual([...CATALOG_PLAN_CODES])
  })

  it.each([
    ["free", 0, "No expiry", "5", 0],
    ["basic", 999, "1 month", "3", 100],
    ["standard", 2999, "3 months", "10", 200],
    ["professional", 5499, "3 months", "20", 500],
    ["premium", 12499, "6 months", "50", 1000],
    ["business", 22499, "12 months", "100", 2000],
  ] as const)("%s has the specified price, validity, listings and credits", (code, price, validity, listings, credits) => {
    const plan = byCode[code]
    expect(plan.price_amount).toBe(price)
    expect(formatPlanValidity(plan)).toBe(validity)
    expect(formatListingAllowance(plan)).toBe(listings)
    expect(planShowcaseCredits({ ...plan, showcase_credit_unit: "credits" })).toBe(credits)
  })

  it("represents Enterprise as unlimited using flags, never a number", () => {
    const plan = byCode.enterprise
    expect(plan.price_amount).toBe(49999)
    expect(formatPlanValidity(plan)).toBe("12 months")
    expect(plan.unlimited_listings).toBe(true)
    expect(plan.publishing_limit).toBeNull()
    expect(plan.showcase_unlimited).toBe(true)
    expect(formatShowcaseAllowance(plan)).toBe("Unlimited")
  })

  it("keeps Free unpurchasable and Professional as the only recommended plan", () => {
    expect(byCode.free.purchase_enabled).toBe(false)
    expect(formatPlanPrice(byCode.free)).toBe("₹0")
    expect(PLAN_CATALOG.filter((plan) => plan.featured).map((plan) => plan.plan_code)).toEqual(["professional"])
  })

  it("formats total-term prices with Indian digit grouping", () => {
    expect(formatPlanPrice(byCode.standard)).toBe("₹2,999")
    expect(formatPlanPrice(byCode.enterprise)).toBe("₹49,999")
  })

  it("gives every plan a description and benefits, with only paid plans advertising invoices", () => {
    for (const plan of PLAN_CATALOG) {
      expect(plan.description.length).toBeGreaterThan(20)
      expect(plan.benefits.length).toBeGreaterThanOrEqual(7)
      expect(plan.benefits.includes("Downloadable subscription invoice")).toBe(plan.plan_code !== "free")
    }
  })
})
