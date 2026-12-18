export type OtpProviderName = "airtel" | "twilio" | "2factor" | "msg91"

/**
 * Why a provider call failed, independent of any one provider's wire format.
 * Categories drive the user-facing message, the HTTP status we return and the
 * admin diagnostics; they never carry secrets.
 */
export type OtpErrorCategory =
  | "configuration"
  | "unconfirmed_spec"
  | "authentication"
  | "authorization"
  | "validation"
  | "dlt"
  | "rate_limit"
  | "provider_unavailable"
  | "network"
  | "timeout"
  | "malformed_response"
  | "provider_rejected"

/**
 * Delivery lifecycle stored on every challenge.
 *  REQUEST_PENDING   - challenge created, provider call not finished
 *  NOT_SENT          - intentionally not sent (login on an unknown/ineligible number)
 *  PROVIDER_ACCEPTED - provider acknowledged the request; this is NOT handset delivery
 *  DELIVERY_UNKNOWN  - the request may or may not have reached the provider (e.g. timeout)
 *  DELIVERED         - confirmed by a provider delivery report
 *  DELIVERY_FAILED   - failure confirmed by a provider delivery report
 *  PROVIDER_REJECTED - provider refused the request
 *  REQUEST_FAILED    - request never reached the provider or failed before acceptance
 */
export type OtpDeliveryState =
  | "REQUEST_PENDING"
  | "NOT_SENT"
  | "PROVIDER_ACCEPTED"
  | "DELIVERY_UNKNOWN"
  | "DELIVERED"
  | "DELIVERY_FAILED"
  | "PROVIDER_REJECTED"
  | "REQUEST_FAILED"

export interface OtpProviderErrorDetails {
  category?: OtpErrorCategory
  httpStatus?: number
  /** Provider-specific status/error code. Never a secret. */
  providerCode?: string
  retryable?: boolean
  /** True when the provider may have processed the request (timeout, connection reset mid-flight). */
  ambiguous?: boolean
}

const CONFIG_CATEGORIES: ReadonlySet<OtpErrorCategory> = new Set([
  "configuration",
  "unconfirmed_spec",
  "authentication",
  "authorization",
])

export class OtpProviderError extends Error {
  readonly category: OtpErrorCategory
  readonly httpStatus?: number
  readonly providerCode?: string
  readonly retryable: boolean
  readonly ambiguous: boolean

  constructor(
    message: string,
    readonly kind: "config" | "delivery" | "unsupported",
    details: OtpProviderErrorDetails = {},
  ) {
    super(message)
    this.name = "OtpProviderError"
    this.category = details.category ?? (kind === "config" ? "configuration" : "provider_rejected")
    this.httpStatus = details.httpStatus
    this.providerCode = details.providerCode
    this.retryable = details.retryable ?? false
    this.ambiguous = details.ambiguous ?? false
  }
}

/** Builds a provider error whose `kind` follows its category. */
export function providerError(category: OtpErrorCategory, message: string, details: Omit<OtpProviderErrorDetails, "category"> = {}) {
  return new OtpProviderError(message, CONFIG_CATEGORIES.has(category) ? "config" : "delivery", { ...details, category })
}

export interface OtpSendResult {
  providerRef?: string
  /** Defaults to PROVIDER_ACCEPTED. */
  deliveryState?: "PROVIDER_ACCEPTED" | "DELIVERY_UNKNOWN"
}

export interface OtpProviderDiagnostics {
  configured: boolean
  /** Names only, never values. */
  missing: string[]
  notes: string[]
}

export interface OtpProvider {
  name: OtpProviderName
  /**
   * True when the provider generates and checks the code itself (Twilio Verify).
   * False when Land2Land generates the code and stores only its HMAC.
   */
  managesCode: boolean
  /**
   * True when the browser, not the server, sends and verifies the code (MSG91 widget).
   * The server then only creates the challenge and later validates the provider's proof.
   */
  clientDriven?: boolean
  supportsInternational: boolean
  /** Throws OtpProviderError("config") when required env vars are missing or the integration is not usable. */
  assertConfigured(): void
  send(input: { phoneE164: string; code?: string; correlationId?: string }): Promise<OtpSendResult>
  check?(input: { phoneE164: string; code: string; providerRef?: string }): Promise<boolean>
  /** Safe-to-display configuration status for admin diagnostics. */
  diagnostics?(): OtpProviderDiagnostics
}

export const PROVIDER_TIMEOUT_MS = 10_000

export function missingEnv(names: string[]): string[] {
  return names.filter((name) => !process.env[name]?.trim())
}
