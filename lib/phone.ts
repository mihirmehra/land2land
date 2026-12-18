/**
 * Phone normalization shared by OTP login and registration.
 *
 * Only Indian mobile numbers are supported. The canonical format is E.164
 * (e.g. "+919876543210"), stored on users as `phone_e164`. Legacy records store
 * `phone_number` as a bare 10-digit number (and occasionally with a 91 / 0 /
 * +91 prefix), so lookups also match those variants via `legacyPhoneVariants`.
 */

export const COUNTRY_DIAL_CODE = "91"
const INDIAN_E164 = /^\+91[6-9]\d{9}$/

/**
 * Cleans what a user types or pastes into the mobile number field down to at
 * most 10 national digits, dropping a leading +91 / 91 / 0 prefix.
 */
export function sanitizeIndianMobileInput(raw: string): string {
  let digits = raw.replace(/\D/g, "")
  if (digits.length > 10 && digits.startsWith("91")) digits = digits.slice(2)
  if (digits.length > 10 && digits.startsWith("0")) digits = digits.slice(1)
  return digits.slice(0, 10)
}

/** True when the value is a complete 10-digit Indian mobile number (starts 6-9). */
export function isValidIndianMobileInput(raw: string): boolean {
  return /^[6-9]\d{9}$/.test(sanitizeIndianMobileInput(raw))
}

/** Returns the +91 E.164 form of an Indian mobile number, or null when it is not one. */
export function normalizePhoneE164(rawPhone: unknown): string | null {
  if (typeof rawPhone !== "string" || rawPhone.length > 32) return null

  const trimmed = rawPhone.trim()
  let digits = trimmed.replace(/\D/g, "")
  if (!digits) return null

  // An explicit non-Indian international prefix is never accepted.
  if (trimmed.startsWith("+") && !digits.startsWith(COUNTRY_DIAL_CODE)) return null

  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1)
  if (digits.length === 12 && digits.startsWith(COUNTRY_DIAL_CODE)) digits = digits.slice(2)

  const e164 = `+${COUNTRY_DIAL_CODE}${digits}`
  return INDIAN_E164.test(e164) ? e164 : null
}

export function isIndianE164(e164: string): boolean {
  return INDIAN_E164.test(e164)
}

/** Formats historically written to `users.phone_number` for the same number. */
export function legacyPhoneVariants(e164: string): string[] {
  const variants = new Set<string>([e164, e164.slice(1)])
  if (isIndianE164(e164)) {
    const national = e164.slice(3)
    variants.add(national)
    variants.add(`0${national}`)
    variants.add(`91${national}`)
    variants.add(`+91 ${national}`)
  }
  return [...variants]
}

/** Value written to legacy `phone_number` so existing consumers keep working. */
export function legacyPhoneNumberFor(e164: string): string {
  return isIndianE164(e164) ? e164.slice(3) : e164
}

export function maskPhone(e164: string): string {
  return `${e164.slice(0, e164.length - 10 > 0 ? e164.length - 10 : 1)}******${e164.slice(-4)}`
}
