import { describe, expect, it } from "vitest"
import { isIndianE164, legacyPhoneVariants, maskPhone, normalizePhoneE164 } from "./phone"

describe("normalizePhoneE164", () => {
  it.each([
    ["9876543210", "91", "+919876543210"],
    ["+91 98765 43210", "91", "+919876543210"],
    ["919876543210", "91", "+919876543210"],
    ["09876543210", "91", "+919876543210"],
    ["98765-43210", undefined, "+919876543210"],
    ["4155552671", "1", "+14155552671"],
  ])("normalizes %s (%s)", (phone, country, expected) => {
    expect(normalizePhoneE164(phone, country)).toBe(expected)
  })

  it.each([
    ["1234567890", "91"],
    ["98765", "91"],
    ["", "91"],
    ["abc", "91"],
    ["9876543210", "999"],
    [undefined, "91"],
    ["9".repeat(40), "91"],
  ])("rejects %s (%s)", (phone, country) => {
    expect(normalizePhoneE164(phone, country)).toBeNull()
  })
})

describe("phone helpers", () => {
  it("recognises Indian mobile numbers", () => {
    expect(isIndianE164("+919876543210")).toBe(true)
    expect(isIndianE164("+911234567890")).toBe(false)
  })

  it("includes legacy storage variants for lookups", () => {
    expect(legacyPhoneVariants("+919876543210")).toEqual(
      expect.arrayContaining(["+919876543210", "919876543210", "9876543210", "09876543210"]),
    )
  })

  it("masks all but the country prefix and last four digits", () => {
    const masked = maskPhone("+919876543210")
    expect(masked.endsWith("3210")).toBe(true)
    expect(masked).not.toContain("98765")
  })
})
