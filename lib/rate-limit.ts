import crypto from "node:crypto"
import { NextResponse } from "next/server"
import { getDatabase } from "@/lib/mongodb"

/**
 * Shared, MongoDB-backed fixed-window rate limiter. Counters live in the
 * database so every serverless instance sees the same numbers. One atomic
 * findOneAndUpdate per rule keeps concurrent requests accurate.
 *
 * Limits can be tuned without a deploy: set RATE_LIMIT_<PRESET>_IP and
 * RATE_LIMIT_<PRESET>_ID to "<limit>/<windowSeconds>", for example
 * RATE_LIMIT_ENQUIRY_IP="40/3600". RATE_LIMIT_DISABLED=true turns the limiter off.
 */

export const RATE_LIMIT_COLLECTION = "api_rate_limits"

export interface RateLimitRule {
  limit: number
  windowSeconds: number
}

export interface RateLimitPreset {
  name: string
  ip: RateLimitRule
  /** Applied to a caller-supplied identifier such as an email or phone number. */
  identifier?: RateLimitRule
}

// IP limits are generous because many mobile users share one carrier-NAT address.
export const RATE_LIMIT_PRESETS = {
  enquiry: { name: "enquiry", ip: { limit: 40, windowSeconds: 3600 }, identifier: { limit: 10, windowSeconds: 3600 } },
  contact: { name: "contact", ip: { limit: 20, windowSeconds: 3600 }, identifier: { limit: 6, windowSeconds: 3600 } },
  quote: { name: "quote", ip: { limit: 20, windowSeconds: 3600 }, identifier: { limit: 6, windowSeconds: 3600 } },
  login: { name: "login", ip: { limit: 100, windowSeconds: 900 }, identifier: { limit: 10, windowSeconds: 900 } },
  register: { name: "register", ip: { limit: 30, windowSeconds: 3600 }, identifier: { limit: 5, windowSeconds: 3600 } },
  voiceSearch: { name: "voice_search", ip: { limit: 60, windowSeconds: 600 } },
  checkout: { name: "checkout", ip: { limit: 60, windowSeconds: 3600 }, identifier: { limit: 15, windowSeconds: 3600 } },
  savedSearches: { name: "saved-searches", ip: { limit: 120, windowSeconds: 600 }, identifier: { limit: 60, windowSeconds: 600 } },
  favorites: { name: "favorites", ip: { limit: 600, windowSeconds: 600 }, identifier: { limit: 300, windowSeconds: 600 } },
  leadUpdate: { name: "lead_update", ip: { limit: 600, windowSeconds: 600 }, identifier: { limit: 200, windowSeconds: 600 } },
  siteVisits: { name: "site_visits", ip: { limit: 120, windowSeconds: 3600 }, identifier: { limit: 30, windowSeconds: 3600 } },
  checkoutVerify: { name: "checkout_verify", ip: { limit: 120, windowSeconds: 3600 }, identifier: { limit: 40, windowSeconds: 3600 } },
} satisfies Record<string, RateLimitPreset>

export type RateLimitDecision =
  | { allowed: true }
  | { allowed: false; retryAfterSeconds: number; rule: "ip" | "identifier" }

interface Counter {
  _id: string
  count: number
  expires_at: Date
}

interface CounterStore {
  increment(id: string, expiresAt: Date): Promise<number>
}

export function parseRule(raw: string | undefined, fallback: RateLimitRule): RateLimitRule {
  const match = /^(\d{1,6})\/(\d{1,7})$/.exec(raw?.trim() ?? "")
  if (!match) return fallback
  const limit = Number(match[1])
  const windowSeconds = Number(match[2])
  return limit > 0 && windowSeconds > 0 ? { limit, windowSeconds } : fallback
}

export function resolvePreset(preset: RateLimitPreset, env: NodeJS.ProcessEnv = process.env): RateLimitPreset {
  const key = preset.name.toUpperCase()
  return {
    name: preset.name,
    ip: parseRule(env[`RATE_LIMIT_${key}_IP`], preset.ip),
    identifier: preset.identifier ? parseRule(env[`RATE_LIMIT_${key}_ID`], preset.identifier) : undefined,
  }
}

function digest(value: string): string {
  return crypto.createHmac("sha256", process.env.AUTH_SECRET ?? "").update(value).digest("hex").slice(0, 32)
}

export function getClientIp(headers: Pick<Headers, "get">): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim()
  return forwarded || headers.get("x-real-ip")?.trim() || "unknown"
}

async function consume(
  store: CounterStore,
  scope: string,
  key: string,
  rule: RateLimitRule,
  now: number,
): Promise<{ allowed: true } | { allowed: false; retryAfterSeconds: number }> {
  const windowMs = rule.windowSeconds * 1000
  const bucket = Math.floor(now / windowMs)
  const resetAt = (bucket + 1) * windowMs
  const count = await store.increment(`${scope}:${key}:${bucket}`, new Date(resetAt))
  if (count > rule.limit) return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((resetAt - now) / 1000)) }
  return { allowed: true }
}

export async function evaluateRateLimit(
  store: CounterStore,
  preset: RateLimitPreset,
  input: { ip: string; identifier?: string },
  now: number = Date.now(),
): Promise<RateLimitDecision> {
  const ipResult = await consume(store, `${preset.name}:ip`, digest(input.ip), preset.ip, now)
  if (!ipResult.allowed) return { allowed: false, retryAfterSeconds: ipResult.retryAfterSeconds, rule: "ip" }

  const identifier = input.identifier?.trim().toLowerCase()
  if (preset.identifier && identifier) {
    const idResult = await consume(store, `${preset.name}:id`, digest(identifier), preset.identifier, now)
    if (!idResult.allowed) return { allowed: false, retryAfterSeconds: idResult.retryAfterSeconds, rule: "identifier" }
  }
  return { allowed: true }
}

let indexReady: Promise<void> | null = null

async function mongoStore(): Promise<CounterStore> {
  const db = await getDatabase()
  const collection = db.collection<Counter>(RATE_LIMIT_COLLECTION)
  indexReady ??= collection
    .createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 })
    .then(() => undefined)
    .catch((error) => {
      indexReady = null
      throw error
    })
  await indexReady
  return {
    async increment(id, expiresAt) {
      const doc = await collection.findOneAndUpdate(
        { _id: id },
        { $inc: { count: 1 }, $setOnInsert: { expires_at: expiresAt } },
        { upsert: true, returnDocument: "after" },
      )
      return doc?.count ?? 1
    },
  }
}

export function rateLimitResponse(retryAfterSeconds: number): NextResponse {
  return NextResponse.json(
    { error: "Too many requests. Please wait a moment and try again.", retryAfterSeconds },
    { status: 429, headers: { "Retry-After": String(retryAfterSeconds), "Cache-Control": "no-store" } },
  )
}

/**
 * Returns a 429 response when the caller is over the limit, otherwise null.
 * If the limiter itself fails (database unavailable) the request is allowed
 * and the failure is logged, so a limiter outage cannot take the site down.
 */
export async function enforceRateLimit(
  request: { headers: Pick<Headers, "get"> },
  preset: RateLimitPreset,
  options: { identifier?: string | null } = {},
): Promise<NextResponse | null> {
  if (process.env.RATE_LIMIT_DISABLED === "true") return null
  const resolved = resolvePreset(preset)
  try {
    const decision = await evaluateRateLimit(await mongoStore(), resolved, {
      ip: getClientIp(request.headers),
      identifier: options.identifier ?? undefined,
    })
    if (decision.allowed) return null
    console.warn(`[rate-limit] ${resolved.name} blocked by ${decision.rule} rule`)
    return rateLimitResponse(decision.retryAfterSeconds)
  } catch (error) {
    console.error(`[rate-limit] ${resolved.name} limiter unavailable:`, error instanceof Error ? error.message : "unknown error")
    return null
  }
}
