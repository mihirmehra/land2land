import { maskPhone } from "@/lib/phone"

/**
 * Structured, sanitized OTP logging.
 *
 * Events are built from an explicit allowlist of fields so a code, password,
 * token, HMAC secret or full phone number cannot be logged by accident. Free
 * text coming from a provider is truncated, stripped of long digit runs and
 * has any configured secret value redacted.
 */

export interface OtpLogEvent {
  event: string
  level?: "info" | "warn" | "error"
  correlationId?: string
  provider?: string
  purpose?: string
  /** Full E.164 number; it is masked before logging. */
  phoneE164?: string
  httpStatus?: number
  providerCode?: string
  providerRef?: string
  deliveryState?: string
  category?: string
  retryable?: boolean
  ambiguous?: boolean
  durationMs?: number
  attemptsUsed?: number
  detail?: string
}

const SECRET_ENV_NAMES = [
  "AIRTEL_IQ_PASSWORD",
  "AIRTEL_IQ_USERNAME",
  "TWILIO_AUTH_TOKEN",
  "TWILIO_ACCOUNT_SID",
  "TWOFACTOR_API_KEY",
  "MSG91_AUTHKEY",
  "NEXT_PUBLIC_MSG91_WIDGET_TOKEN",
  "OTP_SECRET",
  "AUTH_SECRET",
]

export function redactSecrets(text: string): string {
  let out = text
  for (const name of SECRET_ENV_NAMES) {
    const value = process.env[name]?.trim()
    if (value && value.length >= 4) out = out.split(value).join("[redacted]")
  }
  return out
}

export function sanitizeLogText(text: unknown, max = 200): string {
  if (typeof text !== "string") return ""
  return redactSecrets(text)
    .replace(/\+?\d[\d\s-]{6,}\d/g, "[number]")
    .replace(/\b\d{4,8}\b/g, "[digits]")
    .replace(/\s+/g, " ")
    .slice(0, max)
}

export function logOtpEvent(input: OtpLogEvent): void {
  const { phoneE164, detail, level = "info", providerCode, providerRef, ...rest } = input
  const line = JSON.stringify({
    scope: "otp-auth",
    ...rest,
    ...(providerCode ? { providerCode: sanitizeLogText(providerCode, 64) } : {}),
    ...(providerRef ? { providerRef: redactSecrets(providerRef).slice(0, 128) } : {}),
    ...(phoneE164 ? { recipient: maskPhone(phoneE164) } : {}),
    ...(detail ? { detail: sanitizeLogText(detail) } : {}),
  })
  if (level === "error") console.error(line)
  else if (level === "warn") console.warn(line)
  else console.log(line)
}

export function newCorrelationId(): string {
  return crypto.randomUUID()
}
