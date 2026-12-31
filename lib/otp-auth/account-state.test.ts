import { describe, expect, it } from "vitest"
import { accountRestriction, classifyLoginAccount } from "./users"

const active = { _id: "1", phone_e164: "+919876543210", is_active: true, account_status: "active" }

describe("classifyLoginAccount", () => {
  it("reports an unknown number as not registered", () => {
    expect(classifyLoginAccount([], false)).toBe("not_registered")
  })

  it("reports a removed account as deleted", () => {
    expect(classifyLoginAccount([], true)).toBe("deleted")
  })

  it("reports a deactivated account", () => {
    expect(classifyLoginAccount([{ ...active, is_active: false }], false)).toBe("deactivated")
    expect(classifyLoginAccount([{ ...active, account_status: "inactive" }], false)).toBe("deactivated")
  })

  it("reports a suspended account", () => {
    expect(classifyLoginAccount([{ ...active, account_status: "suspended" }], false)).toBe("suspended")
  })

  it("reports a number shared by several accounts as ambiguous", () => {
    expect(classifyLoginAccount([active, { ...active, _id: "2" }], false)).toBe("ambiguous")
  })

  it("lets the active account through", () => {
    expect(classifyLoginAccount([active], false)).toBe("ok")
  })
})

describe("accountRestriction", () => {
  it("returns null for an active account", () => {
    expect(accountRestriction(active)).toBeNull()
  })
})
