import { describe, expect, it } from "vitest"
import {
  isIndianE164,
  isValidIndianMobileInput,
  legacyPhoneVariants,
  maskPhone,
  normalizePhoneE164,
  sanitizeIndianMobileInput,
} from "./phone"

describe("normalizePhoneE164", () => {
  it.each([
    ["9876543210", "+919876543210"],
    ["+91 98765 43210", "+919876543210"],
    ["919876543210", "+919876543210"],
    ["09876543210", "+919876543210"],
    ["98765-43210", "+919876543210"],
    ["+919876543210", "+919876543210"],
  ])("normalizes %s", (phone, expected) => {
    expect(normalizePhoneE164(phone)).toBe(expected)
  })

  it.each([
    ["1234567890"],
    ["98765"],
    [""],
    ["abc"],
    [undefined],
    ["9".repeat(40)],
    ["+14155552671"],
    ["+44 7911 123456"],
    ["+971501234567"],
    ["4155552671"],
  ])("rejects %s", (phone) => {
    expect(normalizePhoneE164(phone)).toBeNull()
  })
})

describe("Indian mobile input helpers", () => {
  it("strips formatting and the +91 / 0 prefix", () => {
    expect(sanitizeIndianMobileInput("+91 98765 43210")).toBe("9876543210")
    expect(sanitizeIndianMobileInput("09876543210")).toBe("9876543210")
    expect(sanitizeIndianMobileInput("98765abc43210999")).toBe("9876543210")
  })

  it("only accepts 10 digit numbers starting 6-9", () => {
    expect(isValidIndianMobileInput("9876543210")).toBe(true)
    expect(isValidIndianMobileInput("5876543210")).toBe(false)
    expect(isValidIndianMobileInput("98765")).toBe(false)
  })
})

describe("phone helpers", () => {
  it("recognises Indian mobile numbers", () => {
    expect(isIndianE164("+919876543210")).toBe(true)
    expect(isIndianE164("+911234567890")).toBe(false)
    expect(isIndianE164("+14155552671")).toBe(false)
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
