import { OtpProviderError, PROVIDER_TIMEOUT_MS, missingEnv, type OtpProvider } from "./types"

/**
 * 2factor.in compatibility provider. Mirrors the existing lib/otp.ts behavior
 * (VOICE call reading out a code we generate), but reads the API key from
 * TWOFACTOR_API_KEY and verifies the code locally against our stored hash.
 *   GET https://2factor.in/API/V1/{apikey}/VOICE/{phone}/{otp}
 */
export const twoFactorProvider: OtpProvider = {
  name: "2factor",
  managesCode: false,
  supportsInternational: false,

  assertConfigured() {
    if (missingEnv(["TWOFACTOR_API_KEY"]).length) {
      throw new OtpProviderError("2factor.in is not configured (missing TWOFACTOR_API_KEY).", "config")
    }
  },

  async send({ phoneE164, code }) {
    if (!code) throw new OtpProviderError("Missing OTP code.", "config")
    const national = phoneE164.replace(/^\+91/, "")
    const key = encodeURIComponent(process.env.TWOFACTOR_API_KEY!.trim())
    let data: { Status?: string; Details?: string } | null
    try {
      const res = await fetch(`https://2factor.in/API/V1/${key}/VOICE/${national}/${code}`, {
        cache: "no-store",
        signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
      })
      data = await res.json().catch(() => null)
    } catch (error) {
      const name = (error as { name?: string } | null)?.name
      const timedOut = name === "TimeoutError" || name === "AbortError"
      throw new OtpProviderError("Verification call provider did not respond.", "delivery", {
        category: timedOut ? "timeout" : "network",
        retryable: true,
        ambiguous: timedOut,
      })
    }
    if (data?.Status !== "Success") {
      throw new OtpProviderError("Could not place the verification call.", "delivery", {
        category: data ? "provider_rejected" : "malformed_response",
      })
    }
    return { providerRef: data.Details, deliveryState: "PROVIDER_ACCEPTED" }
  },
}
