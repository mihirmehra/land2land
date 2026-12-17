import { OtpProviderError, missingEnv, type OtpProvider } from "./types"

/**
 * Airtel IQ SMS (India, DLT). Land2Land generates the code; only its HMAC is stored.
 *
 * The message body is rendered from AIRTEL_DLT_TEMPLATE_TEXT — the exact text of the
 * approved DLT content template — with the approved variable placeholder `{#var#}`
 * replaced by the OTP. Keep the template text in that one env var only.
 *
 * The HTTP request itself is intentionally NOT implemented: Airtel IQ issues an
 * account-specific endpoint, auth scheme and payload, and those must come from
 * the account's API documentation rather than be guessed. Until `sendAirtelSms`
 * is implemented from that spec, this provider fails closed with a config error
 * so no one is told an OTP was sent when it was not.
 */
const REQUIRED = [
  "AIRTEL_IQ_USERNAME",
  "AIRTEL_IQ_PASSWORD",
  "AIRTEL_DLT_ENTITY_ID",
  "AIRTEL_DLT_SENDER_ID",
  "AIRTEL_DLT_TEMPLATE_ID",
  "AIRTEL_DLT_TEMPLATE_TEXT",
]

const OTP_PLACEHOLDER = "{#var#}"

export function renderAirtelOtpMessage(code: string): string {
  const template = process.env.AIRTEL_DLT_TEMPLATE_TEXT ?? ""
  const occurrences = template.split(OTP_PLACEHOLDER).length - 1
  if (occurrences !== 1) {
    throw new OtpProviderError("AIRTEL_DLT_TEMPLATE_TEXT must contain exactly one {#var#} placeholder.", "config")
  }
  return template.replace(OTP_PLACEHOLDER, code)
}

async function sendAirtelSms(_input: {
  phoneE164: string
  message: string
  senderId: string
  templateId: string
  entityId: string
}): Promise<{ providerRef?: string }> {
  throw new OtpProviderError(
    "Airtel IQ request format has not been configured yet. Provide the Airtel IQ API documentation for this account.",
    "config",
  )
}

export const airtelProvider: OtpProvider = {
  name: "airtel",
  managesCode: false,
  supportsInternational: false,

  assertConfigured() {
    const missing = missingEnv(REQUIRED)
    if (missing.length) throw new OtpProviderError(`Airtel IQ is not configured (missing ${missing.join(", ")}).`, "config")
  },

  async send({ phoneE164, code }) {
    if (!code) throw new OtpProviderError("Missing OTP code.", "config")
    return sendAirtelSms({
      phoneE164,
      message: renderAirtelOtpMessage(code),
      senderId: process.env.AIRTEL_DLT_SENDER_ID!.trim(),
      templateId: process.env.AIRTEL_DLT_TEMPLATE_ID!.trim(),
      entityId: process.env.AIRTEL_DLT_ENTITY_ID!.trim(),
    })
  },
}
