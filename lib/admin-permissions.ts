export const ADMIN_PERMISSIONS = [
  "properties.view",
  "properties.review",
  "properties.edit",
  "users.view",
  "users.manage",
  "associates.manage",
  "leads.view",
  "leads.assign",
  "leads.export",
  "visits.view",
  "visits.manage",
  "payments.view",
  "invoices.manage",
  "subscriptions.manage",
  "credits.adjust",
  "showcases.manage",
  "cms.manage",
  "seo.manage",
  "help.manage",
  "settings.manage",
  "audit.view",
  "roles.manage",
] as const

export type AdminPermission = (typeof ADMIN_PERMISSIONS)[number]

export const ADMIN_ROLES = [
  "super_admin",
  "content_editor",
  "support_staff",
  "finance_manager",
  "listing_reviewer",
  "lead_manager",
] as const

export type AdminRole = (typeof ADMIN_ROLES)[number]

export const ADMIN_ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: "Super Admin",
  content_editor: "Content Editor",
  support_staff: "Support Staff",
  finance_manager: "Finance Manager",
  listing_reviewer: "Listing Reviewer",
  lead_manager: "Lead Manager",
}

export const ROLE_PERMISSIONS: Record<AdminRole, readonly AdminPermission[]> = {
  super_admin: ADMIN_PERMISSIONS,
  content_editor: ["properties.view", "cms.manage", "seo.manage", "help.manage", "showcases.manage"],
  support_staff: ["properties.view", "users.view", "leads.view", "visits.view", "help.manage"],
  finance_manager: ["payments.view", "invoices.manage", "subscriptions.manage", "credits.adjust", "users.view"],
  listing_reviewer: ["properties.view", "properties.review", "properties.edit"],
  lead_manager: ["leads.view", "leads.assign", "leads.export", "visits.view", "visits.manage", "users.view"],
}

export const DEFAULT_ADMIN_ROLE: AdminRole = "super_admin"

export interface AdminPrincipal {
  user_type?: string
  admin_role?: unknown
  admin_permissions?: unknown
}

export function isAdminRole(value: unknown): value is AdminRole {
  return typeof value === "string" && (ADMIN_ROLES as readonly string[]).includes(value)
}

export function isAdminPermission(value: unknown): value is AdminPermission {
  return typeof value === "string" && (ADMIN_PERMISSIONS as readonly string[]).includes(value)
}

/**
 * Admins without a stored role keep full access, so existing accounts are never locked out.
 * A stored role that is not recognised grants nothing (fail closed).
 */
export function resolveAdminRole(principal: AdminPrincipal): AdminRole | null {
  if (principal.user_type !== "admin") return null
  if (principal.admin_role === undefined || principal.admin_role === null || principal.admin_role === "") {
    return DEFAULT_ADMIN_ROLE
  }
  return isAdminRole(principal.admin_role) ? principal.admin_role : null
}

export function resolveAdminPermissions(principal: AdminPrincipal): Set<AdminPermission> {
  const role = resolveAdminRole(principal)
  if (!role) return new Set()
  const granted = new Set<AdminPermission>(ROLE_PERMISSIONS[role])
  if (role !== "super_admin" && Array.isArray(principal.admin_permissions)) {
    for (const permission of principal.admin_permissions) {
      if (isAdminPermission(permission)) granted.add(permission)
    }
  }
  return granted
}

export function hasAdminPermission(principal: AdminPrincipal, permission: AdminPermission): boolean {
  return resolveAdminPermissions(principal).has(permission)
}

export interface RoleChangeRequest {
  role: unknown
  permissions?: unknown
}

export type RoleChangeValidation =
  | { ok: true; role: AdminRole; permissions: AdminPermission[] }
  | { ok: false; status: 400 | 403; error: string }

/**
 * Only an actor holding roles.manage may change roles, nobody may change their own,
 * and extra permissions can never exceed what the actor already holds.
 */
export function validateRoleChange(
  actor: AdminPrincipal & { id: string },
  targetId: string,
  request: RoleChangeRequest,
): RoleChangeValidation {
  if (!hasAdminPermission(actor, "roles.manage")) {
    return { ok: false, status: 403, error: "You do not have permission to manage admin roles." }
  }
  if (actor.id === targetId) {
    return { ok: false, status: 403, error: "You cannot change your own role or permissions." }
  }
  if (!isAdminRole(request.role)) {
    return { ok: false, status: 400, error: "Choose a valid admin role." }
  }
  const requested = request.permissions === undefined ? [] : request.permissions
  if (!Array.isArray(requested) || !requested.every(isAdminPermission)) {
    return { ok: false, status: 400, error: "One or more permissions are not recognised." }
  }
  const actorPermissions = resolveAdminPermissions(actor)
  if (request.role === "super_admin" && resolveAdminRole(actor) !== "super_admin") {
    return { ok: false, status: 403, error: "Only a Super Admin can grant the Super Admin role." }
  }
  const beyondActor = [...new Set(requested)].filter((permission) => !actorPermissions.has(permission))
  if (beyondActor.length > 0) {
    return { ok: false, status: 403, error: "You cannot grant permissions you do not hold." }
  }
  return {
    ok: true,
    role: request.role,
    permissions: request.role === "super_admin" ? [] : [...new Set(requested)],
  }
}
