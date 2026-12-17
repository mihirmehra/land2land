import { ObjectId, type Db } from "mongodb"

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
      projection: { username: 1, display_name: 1, name: 1, phone_number: 1, profile_picture: 1, is_verified: 1 },
    }) : null,
    db.collection("showcase_site_settings").findOne({ key: "digital-showcase" }),
  ])
  if (!associate) return null
  return { showcase, listing, associate, settings }
}
