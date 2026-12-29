import { ObjectId } from "mongodb"
import { getDatabase } from "@/lib/mongodb"
import { createUserNotification } from "@/lib/notifications"

export const SAVED_SEARCHES_COLLECTION = "saved_searches"
export const SAVED_SEARCH_ALERTS_COLLECTION = "saved_search_alerts"
export const MAX_SAVED_SEARCHES_PER_USER = 20
const MAX_ALERT_SCAN = 2000

export type SavedSearchFilters = Record<string, string | string[] | number | boolean>

const TEXT_FILTERS = ["search", "state", "city", "location", "category", "zoning"] as const
const EXACT_FILTERS = ["area_unit", "ownership_type", "facing", "listing_type", "project_status", "segment"] as const
const LIST_FILTERS = ["property_type", "property_category", "target_segment"] as const
const NUMBER_FILTERS = ["minPrice", "maxPrice"] as const
const FLAG_FILTERS = ["corner_plot", "road_access", "water_available", "electricity_available"] as const

const MAX_TEXT = 100
const MAX_LIST_ITEMS = 10
const MAX_PRICE = 1_000_000_000_000

type FilterResult = { ok: true; filters: SavedSearchFilters } | { ok: false; error: string }

/** Keeps only known filters with valid values. Unknown keys are dropped so stored searches cannot carry arbitrary data. */
export function normalizeSavedSearchFilters(input: unknown): FilterResult {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "filters must be an object" }
  }
  const raw = input as Record<string, unknown>
  const filters: SavedSearchFilters = {}

  for (const key of [...TEXT_FILTERS, ...EXACT_FILTERS]) {
    const value = raw[key]
    if (typeof value === "string" && value.trim()) filters[key] = value.trim().slice(0, MAX_TEXT)
  }

  for (const key of LIST_FILTERS) {
    const value = raw[key]
    const list = (Array.isArray(value) ? value : typeof value === "string" ? [value] : [])
      .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
      .map((item) => item.trim().slice(0, MAX_TEXT))
      .slice(0, MAX_LIST_ITEMS)
    if (list.length > 0) filters[key] = [...new Set(list)]
  }

  for (const key of NUMBER_FILTERS) {
    const value = raw[key]
    if (value === undefined || value === null || value === "") continue
    const number = typeof value === "number" ? value : Number(value)
    if (!Number.isFinite(number) || number < 0 || number > MAX_PRICE) {
      return { ok: false, error: `${key} must be a non-negative number` }
    }
    filters[key] = Math.floor(number)
  }

  for (const key of FLAG_FILTERS) {
    if (raw[key] === true || raw[key] === "true") filters[key] = true
  }

  if (typeof filters.minPrice === "number" && typeof filters.maxPrice === "number" && filters.minPrice > filters.maxPrice) {
    return { ok: false, error: "minPrice cannot be greater than maxPrice" }
  }
  if (Object.keys(filters).length === 0) {
    return { ok: false, error: "Add at least one search filter before saving" }
  }
  return { ok: true, filters }
}

export function normalizeSearchName(value: unknown): string | null {
  if (typeof value !== "string") return null
  const name = value.trim().replace(/\s+/g, " ")
  return name.length >= 1 && name.length <= 80 ? name : null
}

function includes(haystack: unknown, needle: string) {
  return typeof haystack === "string" && haystack.toLowerCase().includes(needle.toLowerCase())
}

function equalsIgnoreCase(a: unknown, b: string) {
  return typeof a === "string" && a.toLowerCase() === b.toLowerCase()
}

/** Mirrors the filters used by the public properties search so alerts match what a buyer would see. */
export function matchesSavedSearch(filters: SavedSearchFilters, property: Record<string, unknown>): boolean {
  const text = (key: string) => (typeof filters[key] === "string" ? (filters[key] as string) : null)

  const search = text("search")
  if (search) {
    const fields = ["property_name", "address", "neighborhood", "city", "state", "seller_name", "zoning"]
    if (!fields.some((field) => includes(property[field], search))) return false
  }
  const location = text("location")
  if (location) {
    const fields = ["address", "neighborhood", "city", "state", "property_name"]
    if (!fields.some((field) => includes(property[field], location))) return false
  }
  for (const key of ["state", "city", "zoning"]) {
    const value = text(key)
    if (value && !includes(property[key], value)) return false
  }
  const category = text("category")
  if (category && !includes(property.property_type, category) && !includes(property.property_category, category)) return false

  for (const key of LIST_FILTERS) {
    const list = filters[key]
    if (Array.isArray(list) && !list.some((item) => equalsIgnoreCase(property[key], item))) return false
  }

  const exactMap: Record<string, string> = { segment: "target_segment" }
  for (const key of EXACT_FILTERS) {
    const value = text(key)
    if (!value) continue
    const field = exactMap[key] ?? key
    if (property[field] !== value) return false
  }

  const low = typeof property.lowest_price === "number" ? property.lowest_price : null
  const high = typeof property.max_price === "number" ? property.max_price : null
  if (typeof filters.minPrice === "number" && (low === null || low < filters.minPrice)) return false
  if (typeof filters.maxPrice === "number") {
    const withinBudget = (low !== null && low <= filters.maxPrice) || (high !== null && high <= filters.maxPrice)
    if (!withinBudget) return false
  }

  for (const key of FLAG_FILTERS) {
    if (filters[key] === true && property[key] !== true) return false
  }
  return true
}

/** True only for a listing a buyer can currently see: active and approved. Legacy listings without review_status count as approved. */
export function isPublicListing(property: Record<string, unknown>): boolean {
  const status = property.status
  const statusOk = status === undefined || status === "active" || status === "available"
  const review = property.review_status
  const reviewOk = review === undefined || review === null || review === "approved"
  return statusOk && reviewOk
}

export interface SavedSearchRecord {
  _id: ObjectId
  user_id: string
  name: string
  filters: SavedSearchFilters
  alerts_enabled: boolean
  created_at: Date
  updated_at: Date
}

let indexesReady: Promise<unknown> | null = null

async function ensureIndexes() {
  if (!indexesReady) {
    indexesReady = getDatabase()
      .then(async (db) => {
        await db.collection(SAVED_SEARCHES_COLLECTION).createIndex({ user_id: 1, updated_at: -1 })
        await db.collection(SAVED_SEARCHES_COLLECTION).createIndex({ alerts_enabled: 1 })
        await db.collection(SAVED_SEARCH_ALERTS_COLLECTION).createIndex({ search_id: 1, property_id: 1 }, { unique: true })
      })
      .catch((error) => {
        indexesReady = null
        throw error
      })
  }
  return indexesReady
}

async function searches() {
  await ensureIndexes()
  return (await getDatabase()).collection<SavedSearchRecord>(SAVED_SEARCHES_COLLECTION)
}

export function serializeSavedSearch(record: SavedSearchRecord) {
  return {
    id: record._id.toString(),
    name: record.name,
    filters: record.filters,
    alerts_enabled: record.alerts_enabled,
    created_at: record.created_at,
    updated_at: record.updated_at,
  }
}

export async function listSavedSearches(userId: string) {
  const collection = await searches()
  const records = await collection.find({ user_id: userId }).sort({ updated_at: -1 }).limit(MAX_SAVED_SEARCHES_PER_USER).toArray()
  return records.map(serializeSavedSearch)
}

export async function createSavedSearch(userId: string, input: { name: string; filters: SavedSearchFilters; alerts_enabled: boolean }) {
  const collection = await searches()
  if ((await collection.countDocuments({ user_id: userId })) >= MAX_SAVED_SEARCHES_PER_USER) {
    return { ok: false as const, reason: "limit" as const }
  }
  const now = new Date()
  const record = { _id: new ObjectId(), user_id: userId, ...input, created_at: now, updated_at: now }
  await collection.insertOne(record)
  return { ok: true as const, search: serializeSavedSearch(record) }
}

export async function updateSavedSearch(
  userId: string,
  id: string,
  changes: { name?: string; filters?: SavedSearchFilters; alerts_enabled?: boolean },
) {
  if (!ObjectId.isValid(id)) return null
  const collection = await searches()
  const updated = await collection.findOneAndUpdate(
    { _id: new ObjectId(id), user_id: userId },
    { $set: { ...changes, updated_at: new Date() } },
    { returnDocument: "after" },
  )
  return updated ? serializeSavedSearch(updated) : null
}

export async function deleteSavedSearch(userId: string, id: string) {
  if (!ObjectId.isValid(id)) return false
  const collection = await searches()
  const result = await collection.deleteOne({ _id: new ObjectId(id), user_id: userId })
  if (result.deletedCount === 1) {
    const db = await getDatabase()
    await db.collection(SAVED_SEARCH_ALERTS_COLLECTION).deleteMany({ search_id: id })
  }
  return result.deletedCount === 1
}

/**
 * Notifies buyers whose saved searches match a listing that has just been published.
 * Call only when a listing becomes public. Each (search, listing) pair alerts at most once.
 */
export async function dispatchSavedSearchAlerts(listingId: string): Promise<{ matched: number; alerted: number }> {
  if (!ObjectId.isValid(listingId)) return { matched: 0, alerted: 0 }
  const db = await getDatabase()
  const property = (await db.collection("properties").findOne({ _id: new ObjectId(listingId) })) as Record<string, unknown> | null
  if (!property || !isPublicListing(property)) return { matched: 0, alerted: 0 }

  await ensureIndexes()
  const ownerId = typeof property.associate === "string" ? property.associate : null
  const candidates = await db
    .collection<SavedSearchRecord>(SAVED_SEARCHES_COLLECTION)
    .find({ alerts_enabled: true })
    .limit(MAX_ALERT_SCAN)
    .toArray()

  const matches = candidates.filter((search) => search.user_id !== ownerId && matchesSavedSearch(search.filters, property))
  if (matches.length === 0) return { matched: 0, alerted: 0 }

  const userIds = [...new Set(matches.map((search) => search.user_id))].filter((id) => ObjectId.isValid(id))
  const users = await db
    .collection("users")
    .find({ _id: { $in: userIds.map((id) => new ObjectId(id)) } } as never, { projection: { notification_preferences: 1, is_active: 1 } })
    .toArray()
  const allowed = new Set(
    users
      .filter((user) => {
        const prefs = (user as { notification_preferences?: { saved_search_alerts?: boolean } }).notification_preferences
        return prefs?.saved_search_alerts !== false && (user as { is_active?: boolean }).is_active !== false
      })
      .map((user) => String(user._id)),
  )

  const title = typeof property.property_name === "string" && property.property_name ? property.property_name : "New listing"
  const slug = typeof property.slug === "string" && property.slug ? property.slug : listingId
  let alerted = 0
  for (const search of matches) {
    if (!allowed.has(search.user_id)) continue
    const searchId = search._id.toString()
    try {
      await db.collection(SAVED_SEARCH_ALERTS_COLLECTION).insertOne({ search_id: searchId, property_id: listingId, created_at: new Date() })
    } catch (error) {
      if ((error as { code?: number }).code === 11000) continue
      throw error
    }
    await createUserNotification(db, search.user_id, {
      eventId: `${searchId}:${listingId}`,
      type: "saved_search_match",
      title: `New match for "${search.name}"`,
      description: title,
      href: `/properties/${slug}`,
    })
    alerted += 1
  }
  return { matched: matches.length, alerted }
}
