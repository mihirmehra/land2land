/**
 * Authoritative seven-plan catalog. This module is free of server-only imports so the
 * admin UI, pricing page and API routes can share the same formatting helpers.
 *
 * The catalog is applied to the database by `syncPlanCatalog` (lib/agent-subscriptions.ts).
 * After that, the database is the source of truth: admin edits are never overwritten
 * unless this version number is raised.
 */

export const PLAN_CATALOG_VERSION = 2
export const SHOWCASE_COST_CREDITS = 100

export const CATALOG_PLAN_CODES = ["free", "basic", "standard", "professional", "premium", "business", "enterprise"] as const
export type CatalogPlanCode = (typeof CATALOG_PLAN_CODES)[number]

/** Plan codes that predate the seven-plan catalog. They stay valid for existing subscriptions only. */
export const LEGACY_PLAN_CODES = ["starter", "growth", "pro"] as const

export type CatalogPlan = {
  plan_code: CatalogPlanCode
  name: string
  description: string
  billing_cycle: "free" | "monthly" | "quarterly" | "half_yearly" | "yearly"
  price_amount: number
  publishing_limit: number | null
  unlimited_listings: boolean
  showcase_credits: number
  showcase_unlimited: boolean
  showcase_enabled: boolean
  benefits: string[]
  display_order: number
  featured: boolean
  purchase_enabled: boolean
}

export const PLAN_CATALOG: CatalogPlan[] = [
  {
    plan_code: "free", name: "Free", billing_cycle: "free", price_amount: 0,
    description: "Start your real estate journey with Land2Land and publish your first five land listings for free, with no expiry.",
    publishing_limit: 5, unlimited_listings: false, showcase_credits: 0, showcase_unlimited: false, showcase_enabled: false,
    benefits: ["Publish up to 5 property listings", "No subscription expiry", "Associate dashboard access", "Manage property listings", "Receive buyer enquiries", "Lead management", "Property brochure PDF downloads"],
    display_order: 0, featured: false, purchase_enabled: false,
  },
  {
    plan_code: "basic", name: "Basic", billing_cycle: "monthly", price_amount: 999,
    description: "An affordable starter plan for individual property agents who want to publish and promote their land listings.",
    publishing_limit: 3, unlimited_listings: false, showcase_credits: 100, showcase_unlimited: false, showcase_enabled: true,
    benefits: ["Publish up to 3 property listings", "1 digital property showcase page", "100 showcase credits", "1 month subscription validity", "Professional property brochure PDF", "OTP-verified buyer enquiries", "Associate dashboard access", "Lead management", "Downloadable payment invoice"],
    display_order: 1, featured: false, purchase_enabled: true,
  },
  {
    plan_code: "standard", name: "Standard", billing_cycle: "quarterly", price_amount: 2999,
    description: "Designed for active property brokers who need more listings and professional digital showcases.",
    publishing_limit: 10, unlimited_listings: false, showcase_credits: 200, showcase_unlimited: false, showcase_enabled: true,
    benefits: ["Publish up to 10 property listings", "2 digital property showcase pages", "200 showcase credits", "3 months subscription validity", "Professional property brochure PDFs", "OTP-verified buyer enquiries", "Lead management", "Property listing management", "Downloadable payment invoice"],
    display_order: 2, featured: false, purchase_enabled: true,
  },
  {
    plan_code: "professional", name: "Professional", billing_cycle: "quarterly", price_amount: 5499,
    description: "The recommended plan for professional property agents looking to grow their land portfolio and generate more verified enquiries.",
    publishing_limit: 20, unlimited_listings: false, showcase_credits: 500, showcase_unlimited: false, showcase_enabled: true,
    benefits: ["Publish up to 20 property listings", "5 digital property showcase pages", "500 showcase credits", "3 months subscription validity", "Professional property brochure PDFs", "OTP-verified buyer enquiries", "Lead management", "Property performance tracking", "Downloadable payment invoice"],
    display_order: 3, featured: true, purchase_enabled: true,
  },
  {
    plan_code: "premium", name: "Premium", billing_cycle: "half_yearly", price_amount: 12499,
    description: "A powerful six-month plan for established real estate agents managing a larger property portfolio.",
    publishing_limit: 50, unlimited_listings: false, showcase_credits: 1000, showcase_unlimited: false, showcase_enabled: true,
    benefits: ["Publish up to 50 property listings", "10 digital property showcase pages", "1,000 showcase credits", "6 months subscription validity", "Professional property brochure PDFs", "OTP-verified buyer enquiries", "Lead management", "Property performance tracking", "Downloadable payment invoice"],
    display_order: 4, featured: false, purchase_enabled: true,
  },
  {
    plan_code: "business", name: "Business", billing_cycle: "yearly", price_amount: 22499,
    description: "An annual subscription designed for real estate agencies and businesses managing multiple property listings.",
    publishing_limit: 100, unlimited_listings: false, showcase_credits: 2000, showcase_unlimited: false, showcase_enabled: true,
    benefits: ["Publish up to 100 property listings", "20 digital property showcase pages", "2,000 showcase credits", "12 months subscription validity", "Professional property brochure PDFs", "OTP-verified buyer enquiries", "Lead management", "Property performance tracking", "Downloadable payment invoice"],
    display_order: 5, featured: false, purchase_enabled: true,
  },
  {
    plan_code: "enterprise", name: "Enterprise", billing_cycle: "yearly", price_amount: 49999,
    description: "Our highest-level annual subscription for large real estate companies, agencies and high-volume property professionals.",
    publishing_limit: null, unlimited_listings: true, showcase_credits: 0, showcase_unlimited: true, showcase_enabled: true,
    benefits: ["Unlimited property listings", "Unlimited digital property showcase pages", "12 months subscription validity", "Unlimited showcase allowance", "Professional property brochure PDFs", "OTP-verified buyer enquiries", "Lead management", "Property performance tracking", "Downloadable payment invoice"],
    display_order: 6, featured: false, purchase_enabled: true,
  },
]

type PlanLike = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- lets interfaces and Mongo documents satisfy this weak type
  [key: string]: any
  showcase_credits?: unknown
  showcase_credit_unit?: unknown
  showcase_enabled?: unknown
  showcase_unlimited?: unknown
}

/**
 * Plans saved before the catalog stored showcase *pages*; the catalog stores *credits*.
 * `showcase_credit_unit: "credits"` marks a record as already converted.
 */
export function planShowcaseCredits(plan: PlanLike): number {
  if (plan.showcase_enabled === false || plan.showcase_unlimited === true) return 0
  const value = Math.max(0, Number(plan.showcase_credits || 0))
  return plan.showcase_credit_unit === "credits" ? value : value * SHOWCASE_COST_CREDITS
}

export function planShowcasePages(plan: PlanLike): number | "unlimited" {
  if (plan.showcase_enabled === false) return 0
  if (plan.showcase_unlimited === true) return "unlimited"
  return Math.floor(planShowcaseCredits(plan) / SHOWCASE_COST_CREDITS)
}

type CyclePlan = { billing_cycle?: string | null; duration_days?: number | null }

export function formatPlanValidity(plan: CyclePlan): string {
  switch (plan.billing_cycle) {
    case "free": return "No expiry"
    case "monthly": return "1 month"
    case "quarterly": return "3 months"
    case "half_yearly": return "6 months"
    case "yearly": return "12 months"
    case "custom": return plan.duration_days ? `${plan.duration_days} days` : "Custom duration"
    default: return "Not configured"
  }
}

export function formatPlanPrice(plan: { price_amount?: number | null; currency?: string | null; billing_cycle?: string | null }): string {
  if (plan.billing_cycle === "free") return "₹0"
  if (plan.price_amount == null) return "Price not configured"
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: plan.currency || "INR", maximumFractionDigits: 0 }).format(plan.price_amount)
}

export function formatListingAllowance(plan: { unlimited_listings?: boolean; publishing_limit?: number | null }): string {
  if (plan.unlimited_listings) return "Unlimited"
  return plan.publishing_limit == null ? "Not configured" : String(plan.publishing_limit)
}

export function formatShowcaseAllowance(plan: PlanLike): string {
  const pages = planShowcasePages(plan)
  if (pages === "unlimited") return "Unlimited"
  if (pages === 0) return "None"
  return `${pages} ${pages === 1 ? "page" : "pages"} · ${planShowcaseCredits(plan).toLocaleString("en-IN")} credits`
}
