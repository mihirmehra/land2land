export type SocialUserType = "customer" | "associate"

export const SOCIAL_USER_TYPE_LABELS: Record<SocialUserType, string> = {
  customer: "Buyer",
  associate: "Associate",
}

/** Only the two public account types may be chosen during social sign-in. Admin is never selectable. */
export function parseSocialUserType(value: unknown): SocialUserType | null {
  return value === "customer" || value === "associate" ? value : null
}

export interface RoleMismatch {
  status: number
  message: string
}

/**
 * The stored role always wins. A selection that disagrees with an existing account is rejected
 * so the choice can never change or escalate that account's role.
 */
export function socialRoleMismatch(existingType: unknown, selected: SocialUserType): RoleMismatch | null {
  if (existingType === "admin") {
    return { status: 403, message: "This account cannot sign in here. Please use the admin login." }
  }
  const stored: SocialUserType = existingType === "associate" ? "associate" : "customer"
  if (stored === selected) return null
  return {
    status: 409,
    message: `This account is registered as ${stored === "associate" ? "an Associate" : "a Buyer"}. Please choose ${SOCIAL_USER_TYPE_LABELS[stored]} to continue.`,
  }
}

export const SOCIAL_USER_TYPE_REQUIRED_MESSAGE = "Please choose whether you are signing in as a Buyer or an Associate."
