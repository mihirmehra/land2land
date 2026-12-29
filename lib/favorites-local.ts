export const LOCAL_FAVORITES_KEY = "favoriteProperties"

export interface LocalFavorite {
  _id: string
}

function isLocalFavorite(value: unknown): value is LocalFavorite {
  return typeof value === "object" && value !== null && typeof (value as { _id?: unknown })._id === "string"
}

/** Drops malformed entries and duplicates, keeping the first occurrence. */
export function sanitizeLocalFavorites(input: unknown): LocalFavorite[] {
  if (!Array.isArray(input)) return []
  const seen = new Set<string>()
  const result: LocalFavorite[] = []
  for (const item of input) {
    if (!isLocalFavorite(item) || seen.has(item._id)) continue
    seen.add(item._id)
    result.push(item)
  }
  return result
}

export function toggleLocalFavorite(list: LocalFavorite[], item: LocalFavorite) {
  const exists = list.some((entry) => entry._id === item._id)
  return {
    saved: !exists,
    next: exists ? list.filter((entry) => entry._id !== item._id) : [...list, item],
  }
}

export function readLocalFavorites(): LocalFavorite[] {
  if (typeof window === "undefined") return []
  try {
    return sanitizeLocalFavorites(JSON.parse(window.localStorage.getItem(LOCAL_FAVORITES_KEY) || "[]"))
  } catch {
    return []
  }
}

export function writeLocalFavorites(list: LocalFavorite[]) {
  try {
    window.localStorage.setItem(LOCAL_FAVORITES_KEY, JSON.stringify(list))
  } catch {
    // Storage can be unavailable (private mode, quota); guests simply lose persistence.
  }
}

export function clearLocalFavorites() {
  try {
    window.localStorage.removeItem(LOCAL_FAVORITES_KEY)
  } catch {
    // Nothing to clear if storage is unavailable.
  }
}
