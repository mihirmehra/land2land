import crypto from "crypto"

export interface ParsedDeliveryReport {
  providerRef: string
  state: "DELIVERED" | "DELIVERY_FAILED"
  providerCode?: string
}

const DELIVERED = new Set(["delivered", "delivrd", "success", "sent_delivered"])
const FAILED = new Set(["failed", "undelivered", "undeliv", "rejected", "expired", "undeliverable"])

function pickString(body: Record<string, unknown>, keys: string[]): string | undefined {
  for (const key of keys) {
    const value = body[key]
    if (typeof value === "string" && value.trim()) return value.trim()
    if (typeof value === "number") return String(value)
  }
  return undefined
}

/**
 * Normalizes a delivery report. Only a positively recognised final status is
 * accepted; anything else (including "submitted" / "pending") is ignored so an
 * interim report can never mark a message delivered or failed.
 *
 * The field names are tolerant aliases because the Airtel IQ delivery-report
 * format has not been confirmed. Replace with the documented mapping once known.
 */
export function parseDeliveryReport(body: unknown): ParsedDeliveryReport | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null
  const record = body as Record<string, unknown>
  const providerRef = pickString(record, ["provider_ref", "providerRef", "message_id", "messageId", "msgId", "id"])
  const status = pickString(record, ["status", "delivery_status", "deliveryStatus", "state"])?.toLowerCase()
  if (!providerRef || providerRef.length > 128 || !status) return null

  const providerCode = pickString(record, ["code", "error_code", "errorCode", "reason"])?.slice(0, 64)
  if (DELIVERED.has(status)) return { providerRef, state: "DELIVERED", providerCode }
  if (FAILED.has(status)) return { providerRef, state: "DELIVERY_FAILED", providerCode }
  return null
}

/** Constant-time check of the shared secret sent by the provider; fails closed when no secret is configured. */
export function isAuthorizedReport(request: Request): "ok" | "unconfigured" | "denied" {
  const expected = process.env.OTP_DLR_WEBHOOK_SECRET?.trim()
  if (!expected) return "unconfigured"
  const header = request.headers.get("x-otp-dlr-secret") ?? request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? ""
  const a = crypto.createHash("sha256").update(header).digest()
  const b = crypto.createHash("sha256").update(expected).digest()
  return crypto.timingSafeEqual(a, b) ? "ok" : "denied"
}
