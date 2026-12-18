import { newCorrelationId } from "../log"
import { sendViaAirtel } from "./airtel-client"
import { airtelApiSpec, type AirtelApiSpec, type AirtelConfig } from "./airtel-spec"
import { providerError, missingEnv, type OtpProvider } from "./types"

/**
 * Airtel IQ SMS (India, DLT). Land2Land generates the code; only its HMAC is stored.
 *
 * The message body is rendered from AIRTEL_DLT_TEMPLATE_TEXT, the exact text of the
 * approved DLT content template, with the approved variable placeholder `{#var#}`
 * replaced by the OTP. Keep the template text in that one env var only.
 *
 * The wire contract (URL path, auth, body, response parsing) lives in
 * airtel-spec.ts and is intentionally unconfirmed; see that file.
 */
const REQUIRED = [
  "AIRTEL_IQ_API_ENDPOINT",
  "AIRTEL_IQ_USERNAME",
  "AIRTEL_IQ_PASSWORD",
  "AIRTEL_DLT_ENTITY_ID",
  "AIRTEL_DLT_SENDER_ID",
  "AIRTEL_DLT_TEMPLATE_ID",
  "AIRTEL_DLT_TEMPLATE_TEXT",
]

const OTP_PLACEHOLDER = "{#var#}"

export function renderAirtelOtpMessage(code: string, template = process.env.AIRTEL_DLT_TEMPLATE_TEXT ?? ""): string {
  const occurrences = template.split(OTP_PLACEHOLDER).length - 1
  if (occurrences !== 1) {
    throw providerError("configuration", "AIRTEL_DLT_TEMPLATE_TEXT must contain exactly one {#var#} placeholder.")
  }
  return template.replace(OTP_PLACEHOLDER, code)
}

function validateEndpoint(raw: string): URL {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw providerError("configuration", "AIRTEL_IQ_API_ENDPOINT is not a valid URL.")
  }
  if (url.protocol !== "https:") throw providerError("configuration", "AIRTEL_IQ_API_ENDPOINT must use https.")
  if (url.username || url.password) {
    throw providerError("configuration", "AIRTEL_IQ_API_ENDPOINT must not contain credentials.")
  }
  return url
}

export function readAirtelConfig(): AirtelConfig {
  const missing = missingEnv(REQUIRED)
  if (missing.length) throw providerError("configuration", `Airtel IQ is not configured (missing ${missing.join(", ")}).`)
  const endpoint = validateEndpoint(process.env.AIRTEL_IQ_API_ENDPOINT!.trim())
  renderAirtelOtpMessage("000000")
  return {
    endpoint: endpoint.toString(),
    username: process.env.AIRTEL_IQ_USERNAME!.trim(),
    password: process.env.AIRTEL_IQ_PASSWORD!,
    customerId: process.env.AIRTEL_IQ_CUSTOMER_ID?.trim() || undefined,
    entityId: process.env.AIRTEL_DLT_ENTITY_ID!.trim(),
    senderId: process.env.AIRTEL_DLT_SENDER_ID!.trim(),
    templateId: process.env.AIRTEL_DLT_TEMPLATE_ID!.trim(),
  }
}

export function createAirtelProvider(spec: AirtelApiSpec, fetchImpl?: typeof fetch): OtpProvider {
  return {
    name: "airtel",
    managesCode: false,
    supportsInternational: false,

    assertConfigured() {
      readAirtelConfig()
      if (!spec.confirmed) {
        throw providerError(
          "unconfirmed_spec",
          "Airtel IQ API contract is not confirmed yet (lib/otp-auth/providers/airtel-spec.ts).",
        )
      }
    },

    async send({ phoneE164, code, correlationId }) {
      if (!code) throw providerError("configuration", "Missing OTP code.")
      const config = readAirtelConfig()
      return sendViaAirtel({
        spec,
        config,
        recipientE164: phoneE164,
        message: renderAirtelOtpMessage(code),
        correlationId: correlationId ?? newCorrelationId(),
        fetchImpl,
      })
    },

    diagnostics() {
      const missing = missingEnv(REQUIRED)
      const notes: string[] = []
      if (!spec.confirmed) notes.push("Airtel IQ API contract is not confirmed (airtel-spec.ts). Sending is disabled.")
      if (!missing.length) {
        try {
          const host = validateEndpoint(process.env.AIRTEL_IQ_API_ENDPOINT!.trim()).host
          notes.push(`Endpoint host: ${host}`)
          renderAirtelOtpMessage("000000")
        } catch (error) {
          notes.push(error instanceof Error ? error.message : "Invalid configuration.")
        }
      }
      return { configured: !missing.length && spec.confirmed && notes.every((note) => !note.includes("must")), missing, notes }
    },
  }
}

export const airtelProvider = createAirtelProvider(airtelApiSpec)
