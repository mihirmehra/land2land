import { describe, expect, it } from "vitest"
import { parseSocialUserType, socialRoleMismatch } from "./social-account-type"

describe("parseSocialUserType", () => {
  it("accepts only customer and associate", () => {
    expect(parseSocialUserType("customer")).toBe("customer")
    expect(parseSocialUserType("associate")).toBe("associate")
  })

  it.each([["admin"], [""], [undefined], [null], [1], ["Associate"], [{}]])("rejects %s", (value) => {
    expect(parseSocialUserType(value)).toBeNull()
  })
})

describe("socialRoleMismatch", () => {
  it("allows a matching role", () => {
    expect(socialRoleMismatch("customer", "customer")).toBeNull()
    expect(socialRoleMismatch("associate", "associate")).toBeNull()
  })

  it("treats a missing stored type as a buyer", () => {
    expect(socialRoleMismatch(undefined, "customer")).toBeNull()
    expect(socialRoleMismatch(undefined, "associate")?.status).toBe(409)
  })

  it("rejects a buyer choosing associate and names the stored role", () => {
    const result = socialRoleMismatch("customer", "associate")
    expect(result?.status).toBe(409)
    expect(result?.message).toContain("Buyer")
  })

  it("rejects an associate choosing buyer and names the stored role", () => {
    const result = socialRoleMismatch("associate", "customer")
    expect(result?.status).toBe(409)
    expect(result?.message).toContain("Associate")
  })

  it("never lets an admin account through the public flow", () => {
    expect(socialRoleMismatch("admin", "customer")?.status).toBe(403)
    expect(socialRoleMismatch("admin", "associate")?.status).toBe(403)
  })
})
