export type UpdatePlatform = "android" | "ios"
export type UpdateStatus = "none" | "optional" | "mandatory"

export interface PlatformUpdateConfig {
  enabled: boolean
  latest_version: string
  minimum_version: string
  store_url: string
  release_notes: string
}

export type AppUpdateConfig = Record<UpdatePlatform, PlatformUpdateConfig>

export const GOOGLE_PLAY_LISTING_URL = "https://play.google.com/store/apps/details?id=com.land2land.app"
export const MAX_RELEASE_NOTES_LENGTH = 500

export const DEFAULT_PLATFORM_CONFIG: Record<UpdatePlatform, PlatformUpdateConfig> = {
  android: { enabled: false, latest_version: "", minimum_version: "", store_url: GOOGLE_PLAY_LISTING_URL, release_notes: "" },
  ios: { enabled: false, latest_version: "", minimum_version: "", store_url: "", release_notes: "" },
}

const CONFIG_VERSION = /^\d{1,6}(\.\d{1,6}){0,3}$/
const INSTALLED_VERSION = /^v?(\d{1,6}(?:\.\d{1,6}){0,3})(?![\d.])/i

const STORE_HOSTS: Record<UpdatePlatform, string[]> = {
  android: ["play.google.com"],
  ios: ["apps.apple.com", "itunes.apple.com"],
}

function toParts(version: string): number[] {
  return version.split(".").map(Number)
}

/** Parses a strict dotted numeric version (1 to 4 parts) or returns null. */
export function parseVersion(value: unknown): number[] | null {
  if (typeof value !== "string") return null
  const trimmed = value.trim()
  return CONFIG_VERSION.test(trimmed) ? toParts(trimmed) : null
}

/**
 * Reads the installed version reported by the native wrapper. Tolerates a
 * leading "v" or a trailing build label such as "1.4.0 (23)", but returns null
 * for anything that does not start with a real version number.
 */
export function parseInstalledVersion(value: unknown): number[] | null {
  if (typeof value !== "string") return null
  const match = INSTALLED_VERSION.exec(value.trim())
  return match ? toParts(match[1]) : null
}

/** Numeric comparison, so 1.0.10 is newer than 1.0.9. Missing parts count as 0. */
export function compareParts(a: number[], b: number[]): number {
  const length = Math.max(a.length, b.length)
  for (let index = 0; index < length; index += 1) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0)
    if (difference !== 0) return difference < 0 ? -1 : 1
  }
  return 0
}

export function compareVersions(a: string, b: string): number | null {
  const left = parseVersion(a)
  const right = parseVersion(b)
  return left && right ? compareParts(left, right) : null
}

export function isAllowedStoreUrl(platform: UpdatePlatform, value: unknown): value is string {
  if (typeof value !== "string") return false
  try {
    const url = new URL(value)
    return url.protocol === "https:" && !url.username && !url.password && STORE_HOSTS[platform].includes(url.hostname)
  } catch {
    return false
  }
}

/**
 * Decides what the installed app should show. Anything that cannot be verified
 * (unknown installed version, missing or invalid configuration, no usable store
 * link) resolves to "none" so users are never blocked by a false update.
 */
export function evaluateUpdate(
  platform: UpdatePlatform,
  installedVersion: unknown,
  config: Partial<PlatformUpdateConfig> | null | undefined,
): UpdateStatus {
  if (!config || config.enabled !== true) return "none"
  if (!isAllowedStoreUrl(platform, config.store_url)) return "none"
  const installed = parseInstalledVersion(installedVersion)
  if (!installed) return "none"

  const minimum = parseVersion(config.minimum_version)
  if (minimum && compareParts(installed, minimum) < 0) return "mandatory"

  const latest = parseVersion(config.latest_version)
  if (latest && compareParts(installed, latest) < 0) return "optional"
  return "none"
}

type ValidationResult =
  | { ok: true; value: PlatformUpdateConfig }
  | { ok: false; error: string }

const PLATFORM_LABEL: Record<UpdatePlatform, string> = { android: "Android", ios: "iOS" }

/** Validates and normalises one platform's admin input. Unknown fields are dropped. */
export function validatePlatformConfig(platform: UpdatePlatform, input: unknown): ValidationResult {
  const label = PLATFORM_LABEL[platform]
  if (!input || typeof input !== "object" || Array.isArray(input)) return { ok: false, error: `${label} settings are missing.` }
  const raw = input as Record<string, unknown>

  if (typeof raw.enabled !== "boolean") return { ok: false, error: `${label}: enabled must be true or false.` }
  const text = (key: string) => (typeof raw[key] === "string" ? (raw[key] as string).trim() : raw[key] == null ? "" : null)
  const latest = text("latest_version")
  const minimum = text("minimum_version")
  const storeUrl = text("store_url")
  const notes = text("release_notes")
  if (latest === null || minimum === null || storeUrl === null || notes === null) {
    return { ok: false, error: `${label}: every field must be text.` }
  }

  if (latest && !parseVersion(latest)) return { ok: false, error: `${label}: latest version must look like 1.4.0.` }
  if (minimum && !parseVersion(minimum)) return { ok: false, error: `${label}: minimum version must look like 1.4.0.` }
  if (latest && minimum && (compareVersions(minimum, latest) ?? 0) > 0) {
    return { ok: false, error: `${label}: minimum supported version cannot be newer than the latest version.` }
  }
  if (storeUrl && !isAllowedStoreUrl(platform, storeUrl)) {
    return {
      ok: false,
      error: `${label}: store URL must be an https link on ${STORE_HOSTS[platform].join(" or ")}.`,
    }
  }
  if (notes.length > MAX_RELEASE_NOTES_LENGTH) {
    return { ok: false, error: `${label}: release notes must be ${MAX_RELEASE_NOTES_LENGTH} characters or fewer.` }
  }
  if (raw.enabled) {
    if (!latest && !minimum) return { ok: false, error: `${label}: enter a latest or minimum version before enabling updates.` }
    if (!storeUrl) return { ok: false, error: `${label}: enter the store URL before enabling updates.` }
  }

  return { ok: true, value: { enabled: raw.enabled, latest_version: latest, minimum_version: minimum, store_url: storeUrl, release_notes: notes } }
}

/** Merges stored data over defaults, ignoring anything malformed. */
export function normalizeStoredConfig(stored: unknown): AppUpdateConfig {
  const source = stored && typeof stored === "object" ? (stored as Record<string, unknown>) : {}
  const result = {} as AppUpdateConfig
  for (const platform of ["android", "ios"] as const) {
    const parsed = validatePlatformConfig(platform, { ...DEFAULT_PLATFORM_CONFIG[platform], ...(source[platform] as object | undefined) })
    result[platform] = parsed.ok ? parsed.value : DEFAULT_PLATFORM_CONFIG[platform]
  }
  return result
}
