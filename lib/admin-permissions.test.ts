import { describe, expect, it } from "vitest"
import {
  ADMIN_PERMISSIONS,
  hasAdminPermission,
  resolveAdminPermissions,
  resolveAdminRole,
  validateRoleChange,
} from "./admin-permissions"

describe("admin permissions", () => {
  it("keeps existing admins without a stored role as super admins", () => {
    expect(resolveAdminRole({ user_type: "admin" })).toBe("super_admin")
    expect(resolveAdminPermissions({ user_type: "admin" }).size).toBe(ADMIN_PERMISSIONS.length)
  })

  it("grants nothing to non-admin users", () => {
    expect(hasAdminPermission({ user_type: "associate", admin_role: "super_admin" }, "users.view")).toBe(false)
  })

  it("fails closed on an unrecognised stored role", () => {
    expect(resolveAdminRole({ user_type: "admin", admin_role: "root" })).toBeNull()
    expect(hasAdminPermission({ user_type: "admin", admin_role: "root" }, "properties.view")).toBe(false)
  })

  it("limits staff roles to their own permissions", () => {
    const reviewer = { user_type: "admin", admin_role: "listing_reviewer" }
    expect(hasAdminPermission(reviewer, "properties.review")).toBe(true)
    expect(hasAdminPermission(reviewer, "payments.view")).toBe(false)
    expect(hasAdminPermission(reviewer, "roles.manage")).toBe(false)
  })

  it("adds recognised extra permissions and ignores unknown ones", () => {
    const staff = { user_type: "admin", admin_role: "support_staff", admin_permissions: ["leads.assign", "bogus"] }
    expect(hasAdminPermission(staff, "leads.assign")).toBe(true)
    expect(hasAdminPermission(staff, "payments.view")).toBe(false)
  })
})

describe("validateRoleChange", () => {
  const superAdmin = { id: "a1", user_type: "admin" }

  it("rejects actors without roles.manage", () => {
    const result = validateRoleChange({ id: "a2", user_type: "admin", admin_role: "lead_manager" }, "t1", { role: "support_staff" })
    expect(result).toMatchObject({ ok: false, status: 403 })
  })

  it("rejects changing your own role", () => {
    expect(validateRoleChange(superAdmin, "a1", { role: "support_staff" })).toMatchObject({ ok: false, status: 403 })
  })

  it("rejects unknown roles and permissions", () => {
    expect(validateRoleChange(superAdmin, "t1", { role: "owner" })).toMatchObject({ ok: false, status: 400 })
    expect(validateRoleChange(superAdmin, "t1", { role: "support_staff", permissions: ["nope"] })).toMatchObject({
      ok: false,
      status: 400,
    })
  })

  it("accepts a valid change from a super admin and de-duplicates permissions", () => {
    const result = validateRoleChange(superAdmin, "t1", { role: "support_staff", permissions: ["leads.assign", "leads.assign"] })
    expect(result).toEqual({ ok: true, role: "support_staff", permissions: ["leads.assign"] })
  })

  it("does not store extra permissions for a super admin", () => {
    const result = validateRoleChange(superAdmin, "t1", { role: "super_admin", permissions: ["leads.assign"] })
    expect(result).toEqual({ ok: true, role: "super_admin", permissions: [] })
  })

  it("prevents granting permissions the actor does not hold", () => {
    const delegate = { id: "a3", user_type: "admin", admin_role: "support_staff", admin_permissions: ["roles.manage"] }
    expect(validateRoleChange(delegate, "t1", { role: "support_staff", permissions: ["payments.view"] })).toMatchObject({
      ok: false,
      status: 403,
    })
    expect(validateRoleChange(delegate, "t1", { role: "super_admin" })).toMatchObject({ ok: false, status: 403 })
  })
})
