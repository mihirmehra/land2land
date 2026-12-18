import { OtpProviderError, PROVIDER_TIMEOUT_MS, missingEnv, type OtpProvider } from "./types"

/**
 * Twilio Verify (https://www.twilio.com/docs/verify/api).
 * Twilio generates, delivers and checks the code; we never see or store it.
 */
const REQUIRED = ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_VERIFY_SERVICE_SID"]

function serviceUrl(path: string) {
  return `https://verify.twilio.com/v2/Services/${encodeURIComponent(process.env.TWILIO_VERIFY_SERVICE_SID!.trim())}/${path}`
}

async function post(path: string, form: Record<string, string>) {
  const auth = Buffer.from(
    `${process.env.TWILIO_ACCOUNT_SID!.trim()}:${process.env.TWILIO_AUTH_TOKEN!.trim()}`,
  ).toString("base64")
  return fetch(serviceUrl(path), {
    method: "POST",
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(form),
    cache: "no-store",
    signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
  })
}

export const twilioProvider: OtpProvider = {
  name: "twilio",
  managesCode: true,
  supportsInternational: true,

  assertConfigured() {
    const missing = missingEnv(REQUIRED)
    if (missing.length) throw new OtpProviderError(`Twilio Verify is not configured (missing ${missing.join(", ")}).`, "config")
  },

  async send({ phoneE164 }) {
    let res: Response
    try {
      res = await post("Verifications", { To: phoneE164, Channel: "sms" })
    } catch {
      throw new OtpProviderError("SMS provider did not respond.", "delivery")
    }
    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { code?: number } | null
      console.error("[otp-auth] Twilio send failed", res.status, body?.code ?? "")
      throw new OtpProviderError("SMS provider rejected the request.", "delivery")
    }
    const data = (await res.json()) as { sid?: string }
    return { providerRef: data.sid }
  },

  async check({ phoneE164, code }) {
    let res: Response
    try {
      res = await post("VerificationCheck", { To: phoneE164, Code: code })
    } catch {
      throw new OtpProviderError("SMS provider did not respond.", "delivery")
    }
    // 404 = verification expired, already approved, or max attempts reached.
    if (res.status === 404) return false
    if (!res.ok) {
      console.error("[otp-auth] Twilio check failed", res.status)
      throw new OtpProviderError("Could not verify the code right now.", "delivery")
    }
    const data = (await res.json()) as { status?: string }
    return data.status === "approved"
  },
}
