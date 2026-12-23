import { ObjectId, type ClientSession, type Db } from "mongodb"

/** Plan allowances are stored in pages; one page is worth this many credits. */
export const SHOWCASE_CREDITS_PER_PAGE = 100
export const SHOWCASE_LISTING_STATUSES = ["available", "active"] as const

export type ShowcaseSettings = {
  brandName: string
  permittedTemplates: string[]
  creditCost: number
  enabled: boolean
  eligibleStatuses: string[]
  allowEditPublished: boolean
  requireApproval: boolean
}

export const DEFAULT_SHOWCASE_SETTINGS: ShowcaseSettings = {
  brandName: "Land2Land",
  permittedTemplates: ["premium"],
  creditCost: SHOWCASE_CREDITS_PER_PAGE,
  enabled: true,
  eligibleStatuses: [...SHOWCASE_LISTING_STATUSES],
  allowEditPublished: false,
  requireApproval: true,
}

export function resolveShowcaseSettings(doc: Record<string, any> | null | undefined): ShowcaseSettings {
  const cost = Number(doc?.credit_cost)
  const statuses = Array.isArray(doc?.eligible_statuses)
    ? doc.eligible_statuses.filter((item: unknown) => (SHOWCASE_LISTING_STATUSES as readonly unknown[]).includes(item))
    : DEFAULT_SHOWCASE_SETTINGS.eligibleStatuses
  return {
    brandName: typeof doc?.brand_name === "string" && doc.brand_name ? doc.brand_name : DEFAULT_SHOWCASE_SETTINGS.brandName,
    permittedTemplates: Array.isArray(doc?.permitted_templates) ? doc.permitted_templates : DEFAULT_SHOWCASE_SETTINGS.permittedTemplates,
    creditCost: Number.isSafeInteger(cost) && cost >= 1 && cost <= 100000 ? cost : DEFAULT_SHOWCASE_SETTINGS.creditCost,
    enabled: doc?.enabled !== false,
    eligibleStatuses: statuses,
    allowEditPublished: doc?.allow_edit_published === true,
    requireApproval: doc?.require_approval !== false,
  }
}

export async function getShowcaseSettings(db: Db, session?: ClientSession) {
  return resolveShowcaseSettings(await db.collection("showcase_site_settings").findOne({ key: "digital-showcase" }, { session }))
}

export function showcaseBalance(subscription: Record<string, any> | null | undefined) {
  const granted = Number(subscription?.showcase_credits_granted || 0)
  const used = Number(subscription?.showcase_credits_used || 0)
  const reserved = Number(subscription?.showcase_credits_reserved || 0)
  const unlimited = subscription?.showcase_enabled === true && subscription?.showcase_unlimited === true
  return { granted, used, reserved, unlimited, available: unlimited ? 0 : Math.max(0, granted - used - reserved) }
}

/** Transactions written before the credit scale existed were recorded in pages. */
export function transactionCredits(transaction: Record<string, any>) {
  return Number(transaction.amount || 0) * Number(transaction.credit_scale ?? SHOWCASE_CREDITS_PER_PAGE)
}

let creditScaleMigration: Promise<void> | null = null

/** Converts legacy page-based balances to credits exactly once per subscription. */
export function migrateShowcaseCreditScale(db: Db) {
  if (!creditScaleMigration) {
    const factor = SHOWCASE_CREDITS_PER_PAGE
    creditScaleMigration = (async () => {
      const result = await db.collection("agent_subscriptions").updateMany(
        { showcase_credit_scale: { $exists: false } },
        [{ $set: {
          showcase_credits_granted: { $multiply: [{ $ifNull: ["$showcase_credits_granted", 0] }, factor] },
          showcase_credits_used: { $multiply: [{ $ifNull: ["$showcase_credits_used", 0] }, factor] },
          showcase_credits_reserved: { $multiply: [{ $ifNull: ["$showcase_credits_reserved", 0] }, factor] },
          showcase_credit_scale: factor,
        } }],
      )
      if (result.modifiedCount > 0) {
        await db.collection("admin_activity_logs").insertOne({
          entity_type: "showcase", entity_id: "credit-scale", action: "showcase_credit_scale_migrated",
          note: `Converted ${result.modifiedCount} subscription balances from pages to credits (x${factor}).`, created_at: new Date(),
        })
      }
    })().catch((error) => { creditScaleMigration = null; throw error })
  }
  return creditScaleMigration
}

export function listingIsPublic(listing: Record<string, any> | null | undefined): listing is Record<string, any> {
  if (!listing) return false
  return ["approved", null, undefined].includes(listing.review_status) &&
    ["available", "active", null, undefined].includes(listing.status) &&
    ["available", null, undefined].includes(listing.availability_status) &&
    listing.is_published !== false && listing.published !== false && listing.is_active !== false
}

export async function getPublicShowcase(db: Db, slug: string) {
  const showcase = await db.collection("digital_showcases").findOne({ slug, status: { $in: ["published", "active"] } })
  if (!showcase) return null
  const listing = await db.collection("listings").findOne({ _id: showcase.listing_id })
  if (!listingIsPublic(listing)) return null
  const ownerId = listing?.associate
  const sameOwner = ownerId != null && String(ownerId) === String(showcase.agent_id)
  if (!sameOwner) return null
  const ownerQuery = ownerId ? (typeof ownerId === "string" && ObjectId.isValid(ownerId)
    ? { _id: { $in: [ownerId, new ObjectId(ownerId)] } }
    : { _id: ownerId }) : null
  const [associate, settings] = await Promise.all([
    ownerQuery ? db.collection("users").findOne({ ...ownerQuery, user_type: "associate", account_status: { $in: ["active", null] } }, {
      // The agent's phone number is deliberately not loaded: showcases never expose direct contact details.
      projection: { username: 1, display_name: 1, name: 1, profile_picture: 1, is_verified: 1 },
    }) : null,
    db.collection("showcase_site_settings").findOne({ key: "digital-showcase" }),
  ])
  if (!associate) return null
  return { showcase, listing, associate, settings }
}
