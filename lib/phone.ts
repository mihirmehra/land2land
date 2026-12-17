/**
 * Phone normalization shared by OTP login and registration.
 *
 * Canonical format is E.164 (e.g. "+919876543210"), stored on users as
 * `phone_e164`. Legacy records store `phone_number` as a bare 10-digit Indian
 * number (and occasionally with a 91 / 0 / +91 prefix), so lookups also match
 * those variants via `legacyPhoneVariants`.
 */

export const SUPPORTED_COUNTRY_CODES = ["91", "1", "44", "971", "65", "61"] as const
export type CountryCode = (typeof SUPPORTED_COUNTRY_CODES)[number]

export function normalizePhoneE164(rawPhone: unknown, rawCountryCode: unknown = "91"): string | null {
  if (typeof rawPhone !== "string" || rawPhone.length > 32) return null
  const countryCode = typeof rawCountryCode === "string" ? rawCountryCode.replace(/\D/g, "") : "91"
  if (!(SUPPORTED_COUNTRY_CODES as readonly string[]).includes(countryCode)) return null

  const trimmed = rawPhone.trim()
  let digits = trimmed.replace(/\D/g, "")
  if (!digits) return null

  let e164: string
  if (trimmed.startsWith("+")) {
    e164 = `+${digits}`
  } else if (countryCode === "91") {
    if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1)
    if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2)
    e164 = `+91${digits}`
  } else {
    e164 = `+${countryCode}${digits.replace(/^0+/, "")}`
  }

  if (e164.startsWith("+91")) return /^\+91[6-9]\d{9}$/.test(e164) ? e164 : null
  return /^\+[1-9]\d{7,14}$/.test(e164) ? e164 : null
}

export function isIndianE164(e164: string): boolean {
  return /^\+91[6-9]\d{9}$/.test(e164)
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
