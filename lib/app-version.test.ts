import { describe, expect, it } from "vitest"
import {
  compareVersions,
  evaluateUpdate,
  normalizeStoredConfig,
  parseInstalledVersion,
  validatePlatformConfig,
  type PlatformUpdateConfig,
} from "./app-version"

const androidConfig: PlatformUpdateConfig = {
  enabled: true,
  latest_version: "1.2.0",
  minimum_version: "1.0.5",
  store_url: "https://play.google.com/store/apps/details?id=com.land2land.app",
  release_notes: "",
}
const iosConfig: PlatformUpdateConfig = {
  ...androidConfig,
  store_url: "https://apps.apple.com/in/app/land2land/id123456789",
}

describe("compareVersions", () => {
  it("compares numerically rather than alphabetically", () => {
    expect(compareVersions("1.0.9", "1.0.10")).toBe(-1)
    expect(compareVersions("1.1.0", "1.0.10")).toBe(1)
    expect(compareVersions("2.0.0", "1.99.99")).toBe(1)
  })

  it("treats missing parts as zero", () => {
    expect(compareVersions("1.2", "1.2.0")).toBe(0)
  })

  it("returns null for invalid versions", () => {
    expect(compareVersions("abc", "1.0.0")).toBeNull()
    expect(compareVersions("1.0.0", "")).toBeNull()
  })
})

describe("parseInstalledVersion", () => {
  it("accepts a build label or leading v and rejects junk", () => {
    expect(parseInstalledVersion("1.4.0 (23)")).toEqual([1, 4, 0])
    expect(parseInstalledVersion("v2.0")).toEqual([2, 0])
    expect(parseInstalledVersion("unknown")).toBeNull()
    expect(parseInstalledVersion(undefined)).toBeNull()
  })
})

describe("evaluateUpdate", () => {
  it("shows nothing when versions match", () => {
    expect(evaluateUpdate("android", "1.2.0", androidConfig)).toBe("none")
    expect(evaluateUpdate("android", "1.3.0", androidConfig)).toBe("none")
  })

  it("shows an optional update when older than latest but supported", () => {
    expect(evaluateUpdate("android", "1.0.10", androidConfig)).toBe("optional")
    expect(evaluateUpdate("ios", "1.1.0", iosConfig)).toBe("optional")
  })

  it("requires an update below the minimum supported version", () => {
    expect(evaluateUpdate("android", "1.0.4", androidConfig)).toBe("mandatory")
    expect(evaluateUpdate("android", "1.0.9", { ...androidConfig, minimum_version: "1.0.10" })).toBe("mandatory")
  })

  it("makes older versions mandatory when minimum equals the new release", () => {
    expect(evaluateUpdate("ios", "1.1.9", { ...iosConfig, minimum_version: "1.2.0" })).toBe("mandatory")
  })

  it("never shows a false update for unknown versions or missing configuration", () => {
    expect(evaluateUpdate("android", undefined, androidConfig)).toBe("none")
    expect(evaluateUpdate("android", "garbage", androidConfig)).toBe("none")
    expect(evaluateUpdate("android", "1.0.0", null)).toBe("none")
    expect(evaluateUpdate("android", "1.0.0", { ...androidConfig, latest_version: "", minimum_version: "" })).toBe("none")
  })

  it("stays silent when disabled or the store link is unusable", () => {
    expect(evaluateUpdate("android", "0.1.0", { ...androidConfig, enabled: false })).toBe("none")
    expect(evaluateUpdate("android", "0.1.0", { ...androidConfig, store_url: "" })).toBe("none")
    expect(evaluateUpdate("android", "0.1.0", { ...androidConfig, store_url: iosConfig.store_url })).toBe("none")
  })

  it("keeps platforms independent", () => {
    const stricterIos = { ...iosConfig, minimum_version: "1.2.0" }
    expect(evaluateUpdate("android", "1.1.0", androidConfig)).toBe("optional")
    expect(evaluateUpdate("ios", "1.1.0", stricterIos)).toBe("mandatory")
  })
})

describe("validatePlatformConfig", () => {
  it("accepts a valid configuration and trims values", () => {
    const result = validatePlatformConfig("android", { ...androidConfig, latest_version: " 1.2.0 ", extra: "ignored" })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.value.latest_version).toBe("1.2.0")
      expect(result.value).not.toHaveProperty("extra")
    }
  })

  it("rejects invalid versions, ordering and store URLs", () => {
    expect(validatePlatformConfig("android", { ...androidConfig, latest_version: "one" }).ok).toBe(false)
    expect(validatePlatformConfig("android", { ...androidConfig, minimum_version: "2.0.0" }).ok).toBe(false)
    expect(validatePlatformConfig("android", { ...androidConfig, store_url: "http://play.google.com/store" }).ok).toBe(false)
    expect(validatePlatformConfig("android", { ...androidConfig, store_url: "https://evil.example/app" }).ok).toBe(false)
    expect(validatePlatformConfig("ios", { ...iosConfig, store_url: androidConfig.store_url }).ok).toBe(false)
  })

  it("rejects enabling without versions or store URL and non-boolean flags", () => {
    expect(validatePlatformConfig("ios", { ...iosConfig, latest_version: "", minimum_version: "" }).ok).toBe(false)
    expect(validatePlatformConfig("ios", { ...iosConfig, store_url: "" }).ok).toBe(false)
    expect(validatePlatformConfig("ios", { ...iosConfig, enabled: "yes" }).ok).toBe(false)
    expect(validatePlatformConfig("ios", null).ok).toBe(false)
  })

  it("allows a disabled platform with empty fields", () => {
    expect(validatePlatformConfig("ios", { enabled: false, latest_version: "", minimum_version: "", store_url: "", release_notes: "" }).ok).toBe(true)
  })
})

describe("normalizeStoredConfig", () => {
  it("falls back to safe disabled defaults for malformed data", () => {
    const config = normalizeStoredConfig({ android: { enabled: true, latest_version: "bad" } })
    expect(config.android.enabled).toBe(false)
    expect(config.ios.enabled).toBe(false)
  })
})
