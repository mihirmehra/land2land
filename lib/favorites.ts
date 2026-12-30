import { ObjectId } from "mongodb"
import { getDatabase } from "@/lib/mongodb"

export const FAVORITES_COLLECTION = "buyer_favorites"
export const MAX_FAVORITES_PER_USER = 500
export const MAX_MERGE_BATCH = 100

const OBJECT_ID_PATTERN = /^[a-f0-9]{24}$/i

export function isValidPropertyId(value: unknown): value is string {
  return typeof value === "string" && OBJECT_ID_PATTERN.test(value)
}

/** Keeps only well-formed, unique property ids, in first-seen order, capped at `max`. */
export function normalizePropertyIds(input: unknown, max = MAX_MERGE_BATCH): string[] {
  if (!Array.isArray(input)) return []
  const seen = new Set<string>()
  for (const value of input) {
    if (!isValidPropertyId(value)) continue
    seen.add(value.toLowerCase())
    if (seen.size >= max) break
  }
  return [...seen]
}

const PUBLIC_LISTING_FILTER = {
  $and: [
    { $or: [{ status: "active" }, { status: "available" }, { status: { $exists: false } }] },
    { $or: [{ review_status: "approved" }, { review_status: { $exists: false } }, { review_status: null }] },
  ],
}

const LISTING_PROJECTION = {
  property_name: 1,
  slug: 1,
  property_type: 1,
  main_thumbnail: 1,
  images: { $slice: 1 },
  lowest_price: 1,
  max_price: 1,
  price_range: 1,
  bedrooms: 1,
  bathrooms: 1,
  area_sqft: 1,
  area_value: 1,
  area_unit: 1,
  address: 1,
  neighborhood: 1,
  city: 1,
  state: 1,
  is_featured: 1,
  is_verified: 1,
}

let indexesReady: Promise<unknown> | null = null

async function ensureIndexes() {
  if (!indexesReady) {
    indexesReady = getDatabase()
      .then((db) =>
        Promise.all([
          db.collection(FAVORITES_COLLECTION).createIndex({ user_id: 1, property_id: 1 }, { unique: true }),
          db.collection(FAVORITES_COLLECTION).createIndex({ user_id: 1, created_at: -1 }),
        ]),
      )
      .catch((error) => {
        indexesReady = null
        throw error
      })
  }
  await indexesReady
}

export async function listFavoriteIds(userId: string): Promise<string[]> {
  await ensureIndexes()
  const db = await getDatabase()
  const rows = await db
    .collection(FAVORITES_COLLECTION)
    .find({ user_id: userId }, { projection: { property_id: 1 } })
    .sort({ created_at: -1 })
    .limit(MAX_FAVORITES_PER_USER)
    .toArray()
  return rows.map((row) => String(row.property_id))
}

/** Saved listings in most-recently-saved order. Listings that were removed or unpublished are omitted. */
export async function listFavoriteProperties(userId: string) {
  const ids = await listFavoriteIds(userId)
  if (ids.length === 0) return { ids, properties: [] as Record<string, unknown>[] }

  const db = await getDatabase()
  const listings = await db
    .collection("listings")
    .find({ _id: { $in: ids.map((id) => new ObjectId(id)) }, ...PUBLIC_LISTING_FILTER }, { projection: LISTING_PROJECTION })
    .toArray()

  const byId = new Map(listings.map((listing) => [listing._id.toHexString(), listing]))
  const properties = ids.flatMap((id) => {
    const listing = byId.get(id)
    return listing ? [{ ...listing, _id: id }] : []
  })
  return { ids, properties }
}

export type AddFavoritesResult =
  | { ok: true; added: number; skipped: number }
  | { ok: false; reason: "limit_reached" }

/** Idempotent: re-adding an existing favourite is a no-op, and unknown or unpublished listings are skipped. */
export async function addFavorites(userId: string, propertyIds: string[]): Promise<AddFavoritesResult> {
  const ids = normalizePropertyIds(propertyIds, MAX_MERGE_BATCH)
  if (ids.length === 0) return { ok: true, added: 0, skipped: 0 }

  await ensureIndexes()
  const db = await getDatabase()
  const collection = db.collection(FAVORITES_COLLECTION)

  const existing = await collection
    .find({ user_id: userId, property_id: { $in: ids } }, { projection: { property_id: 1 } })
    .toArray()
  const existingIds = new Set(existing.map((row) => String(row.property_id)))
  const candidates = ids.filter((id) => !existingIds.has(id))
  if (candidates.length === 0) return { ok: true, added: 0, skipped: ids.length }

  const visible = await db
    .collection("listings")
    .find({ _id: { $in: candidates.map((id) => new ObjectId(id)) }, ...PUBLIC_LISTING_FILTER }, { projection: { _id: 1 } })
    .toArray()
  const toInsert = visible.map((listing) => listing._id.toHexString())

  const total = await collection.countDocuments({ user_id: userId })
  if (toInsert.length > 0 && total + toInsert.length > MAX_FAVORITES_PER_USER) {
    return { ok: false, reason: "limit_reached" }
  }

  if (toInsert.length > 0) {
    const now = new Date()
    await collection.bulkWrite(
      toInsert.map((propertyId) => ({
        updateOne: {
          filter: { user_id: userId, property_id: propertyId },
          update: { $setOnInsert: { user_id: userId, property_id: propertyId, created_at: now } },
          upsert: true,
        },
      })),
      { ordered: false },
    )
  }
  return { ok: true, added: toInsert.length, skipped: ids.length - toInsert.length }
}

export async function removeFavorite(userId: string, propertyId: string): Promise<boolean> {
  await ensureIndexes()
  const db = await getDatabase()
  const result = await db.collection(FAVORITES_COLLECTION).deleteOne({ user_id: userId, property_id: propertyId.toLowerCase() })
  return result.deletedCount > 0
}
