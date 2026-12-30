import { describe, expect, it } from "vitest"
import { getPushClickHref } from "./push-click"

const click = (href: unknown) => ({ notification: { additionalData: { href } } })

describe("getPushClickHref", () => {
  it("returns internal paths unchanged", () => {
    expect(getPushClickHref(click("/associate/leads"))).toBe("/associate/leads")
    expect(getPushClickHref(click("/associate/subscription?paid=1"))).toBe("/associate/subscription?paid=1")
  })
  it("rejects external and protocol-relative destinations", () => {
    expect(getPushClickHref(click("https://evil.example"))).toBe("/")
    expect(getPushClickHref(click("//evil.example"))).toBe("/")
    expect(getPushClickHref(click("javascript:alert(1)"))).toBe("/")
  })
  it("falls back to home when data is missing or malformed", () => {
    expect(getPushClickHref(null)).toBe("/")
    expect(getPushClickHref({})).toBe("/")
    expect(getPushClickHref(click(42))).toBe("/")
  })
})
