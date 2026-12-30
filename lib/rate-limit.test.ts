import { describe, expect, it } from "vitest"
import {
  evaluateRateLimit,
  getClientIp,
  parseRule,
  resolvePreset,
  type RateLimitPreset,
} from "@/lib/rate-limit"

function memoryStore() {
  const counts = new Map<string, number>()
  return {
    counts,
    async increment(id: string) {
      const next = (counts.get(id) ?? 0) + 1
      counts.set(id, next)
      return next
    },
  }
}

const preset: RateLimitPreset = {
  name: "test",
  ip: { limit: 3, windowSeconds: 60 },
  identifier: { limit: 2, windowSeconds: 60 },
}

describe("evaluateRateLimit", () => {
  it("allows up to the IP limit and then blocks with a retry delay", async () => {
    const store = memoryStore()
    const now = Date.UTC(2026, 0, 1, 0, 0, 10)
    for (let i = 0; i < 3; i++) {
      expect(await evaluateRateLimit(store, preset, { ip: "1.1.1.1" }, now)).toEqual({ allowed: true })
    }
    const blocked = await evaluateRateLimit(store, preset, { ip: "1.1.1.1" }, now)
    expect(blocked).toMatchObject({ allowed: false, rule: "ip", retryAfterSeconds: 50 })
  })

  it("tracks IPs independently", async () => {
    const store = memoryStore()
    const now = Date.now()
    for (let i = 0; i < 3; i++) await evaluateRateLimit(store, preset, { ip: "1.1.1.1" }, now)
    expect((await evaluateRateLimit(store, preset, { ip: "2.2.2.2" }, now)).allowed).toBe(true)
  })

  it("limits one identifier across different IPs, case-insensitively", async () => {
    const store = memoryStore()
    const now = Date.now()
    expect((await evaluateRateLimit(store, preset, { ip: "1.1.1.1", identifier: "A@x.com" }, now)).allowed).toBe(true)
    expect((await evaluateRateLimit(store, preset, { ip: "2.2.2.2", identifier: "a@x.com " }, now)).allowed).toBe(true)
    const blocked = await evaluateRateLimit(store, preset, { ip: "3.3.3.3", identifier: "a@X.com" }, now)
    expect(blocked).toMatchObject({ allowed: false, rule: "identifier" })
  })

  it("starts a fresh window after the previous one ends", async () => {
    const store = memoryStore()
    const start = Date.UTC(2026, 0, 1, 0, 0, 0)
    for (let i = 0; i < 4; i++) await evaluateRateLimit(store, preset, { ip: "1.1.1.1" }, start)
    expect((await evaluateRateLimit(store, preset, { ip: "1.1.1.1" }, start + 61_000)).allowed).toBe(true)
  })

  it("does not store raw IPs or identifiers in counter keys", async () => {
    const store = memoryStore()
    await evaluateRateLimit(store, preset, { ip: "203.0.113.9", identifier: "person@example.com" })
    const keys = [...store.counts.keys()].join(" ")
    expect(keys).not.toContain("203.0.113.9")
    expect(keys).not.toContain("person@example.com")
  })
})

describe("configuration", () => {
  it("parses limit/window overrides and ignores malformed values", () => {
    const fallback = { limit: 5, windowSeconds: 60 }
    expect(parseRule("40/3600", fallback)).toEqual({ limit: 40, windowSeconds: 3600 })
    expect(parseRule("0/60", fallback)).toEqual(fallback)
    expect(parseRule("abc", fallback)).toEqual(fallback)
    expect(parseRule(undefined, fallback)).toEqual(fallback)
  })

  it("applies environment overrides per preset", () => {
    const resolved = resolvePreset(preset, { RATE_LIMIT_TEST_IP: "9/30", RATE_LIMIT_TEST_ID: "1/30" } as unknown as NodeJS.ProcessEnv)
    expect(resolved.ip).toEqual({ limit: 9, windowSeconds: 30 })
    expect(resolved.identifier).toEqual({ limit: 1, windowSeconds: 30 })
  })

  it("reads the client IP from forwarding headers", () => {
    expect(getClientIp(new Headers({ "x-forwarded-for": "203.0.113.1, 10.0.0.1" }))).toBe("203.0.113.1")
    expect(getClientIp(new Headers({ "x-real-ip": "198.51.100.2" }))).toBe("198.51.100.2")
    expect(getClientIp(new Headers())).toBe("unknown")
  })
})
