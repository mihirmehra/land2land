import { createHash } from "crypto"
import { PROVIDER_TIMEOUT_MS, missingEnv, providerError, type OtpProvider } from "./types"

/**
 * MSG91 OTP Widget (https://docs.msg91.com/otp-widget).
 *
 * The browser SDK sends and verifies the OTP, so this provider never sends an
 * SMS itself. Land2Land only trusts the result after the access token returned
 * by the widget has been validated here, server-side, with the Authkey.
 */
export const MSG91_VERIFY_ACCESS_TOKEN_URL = "https://control.msg91.com/api/v5/widget/verifyAccessToken"

const SERVER_ENV = ["MSG91_AUTHKEY"]
const PUBLIC_ENV = ["NEXT_PUBLIC_MSG91_WIDGET_ID", "NEXT_PUBLIC_MSG91_WIDGET_TOKEN"]

const ACCESS_TOKEN_PATTERN = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/

/** Cheap shape check (JWT) so obviously bad input never reaches MSG91. */
export function isPlausibleAccessToken(value: unknown): value is string {
  return typeof value === "string" && value.length >= 20 && value.length <= 4096 && ACCESS_TOKEN_PATTERN.test(value)
}

/** One-way fingerprint used to remember that a token was already redeemed. */
export function hashAccessToken(token: string): string {
  return createHash("sha256").update(token).digest("hex")
}

/** MSG91 identifiers are the number with country code and no "+": 91XXXXXXXXXX. */
export function msg91IdentifierFor(phoneE164: string): string {
  return phoneE164.replace(/\D/g, "")
}

/** True only when MSG91 verified exactly the number this challenge was created for. */
export function identifierMatchesPhone(verifiedIdentifier: string, phoneE164: string): boolean {
  const trimmed = verifiedIdentifier.trim()
  if (!/^\+?\d{10,15}$/.test(trimmed)) return false
  const digits = trimmed.replace(/\D/g, "")
  const expected = msg91IdentifierFor(phoneE164)
  return digits === expected || (digits.length === 10 && `91${digits}` === expected)
}

/**
 * Validates a widget access token with MSG91 and returns the identifier it was
 * issued for. Throws OtpProviderError:
 *  - category "provider_rejected": the token is invalid, expired or already used
 *  - any other category: MSG91 or our configuration is at fault, not the user
 */
export async function verifyMsg91AccessToken(accessToken: string): Promise<{ identifier: string }> {
  const authkey = process.env.MSG91_AUTHKEY?.trim()
  if (!authkey) throw providerError("configuration", "MSG91_AUTHKEY is not configured.")

  let res: Response
  try {
    res = await fetch(MSG91_VERIFY_ACCESS_TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ authkey, "access-token": accessToken }),
      cache: "no-store",
      signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
    })
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")
    throw providerError(timedOut ? "timeout" : "network", "MSG91 did not respond.", { retryable: true })
  }

  if (res.status === 401 || res.status === 403) {
    throw providerError("authentication", "MSG91 rejected the Authkey.", { httpStatus: res.status })
  }
  if (res.status === 429) throw providerError("rate_limit", "MSG91 rate limit reached.", { httpStatus: res.status, retryable: true })
  if (res.status >= 500) {
    throw providerError("provider_unavailable", "MSG91 is unavailable.", { httpStatus: res.status, retryable: true })
  }

  const body = (await res.json().catch(() => null)) as { type?: unknown; message?: unknown; code?: unknown } | null
  if (!body || typeof body !== "object") {
    throw providerError("malformed_response", "MSG91 returned an unreadable response.", { httpStatus: res.status })
  }

  // HTTP 200 does not mean success: MSG91 reports failures as { type: "error" }.
  if (body.type === "success") {
    if (typeof body.message !== "string" || !body.message.trim()) {
      throw providerError("malformed_response", "MSG91 success response had no identifier.", { httpStatus: res.status })
    }
    return { identifier: body.message.trim() }
  }

  const providerCode = body.code === undefined ? undefined : String(body.code)
  if (body.message === "AuthenticationFailure" || providerCode === "201") {
    throw providerError("authentication", "MSG91 authentication failed (check MSG91_AUTHKEY and its IP whitelist).", {
      httpStatus: res.status,
      providerCode,
    })
  }
  throw providerError("provider_rejected", "MSG91 did not accept the access token.", { httpStatus: res.status, providerCode })
}

export const msg91Provider: OtpProvider = {
  name: "msg91",
  managesCode: true,
  clientDriven: true,
  supportsInternational: false,

  assertConfigured() {
    const missing = missingEnv([...SERVER_ENV, ...PUBLIC_ENV])
    if (missing.length) throw providerError("configuration", `MSG91 is not configured (missing ${missing.join(", ")}).`)
  },

  async send() {
    throw providerError("configuration", "MSG91 OTPs are sent by the browser widget, never by the server.")
  },

  diagnostics() {
    const missing = missingEnv([...SERVER_ENV, ...PUBLIC_ENV])
    return {
      configured: missing.length === 0,
      missing,
      notes: [
        "The browser widget sends and verifies the OTP; the server validates the access token with MSG91 before any session is created.",
        "The MSG91 Authkey must allow this server's IP, or have IP security disabled, for verifyAccessToken to succeed on Vercel.",
      ],
    }
  },
}
