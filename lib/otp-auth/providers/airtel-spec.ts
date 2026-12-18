import { providerError, type OtpErrorCategory } from "./types"

/**
 * THE ONE PLACE the Airtel IQ wire contract lives.
 *
 * The Airtel IQ SMS API is account-specific (endpoint, authentication scheme,
 * request body, success/error response shapes, DLT field names) and its
 * documentation has not been supplied to this project. Nothing below is
 * guessed: `airtelApiSpec.confirmed` stays `false` and the provider refuses to
 * send (fail closed, before any challenge is created) until a real spec is
 * written here from the account's API documentation.
 *
 * To finish the integration:
 *   1. Implement `buildSendRequest` (URL path, method, auth headers, body, DLT fields).
 *   2. Implement `interpretSendResponse` (what counts as accepted / rejected, and
 *      the provider message id to store as providerRef).
 *   3. Optionally implement `classifyHttpFailure` for provider-specific error bodies
 *      (invalid credentials, DLT template mismatch, insufficient balance, ...).
 *   4. Set `confirmed: true`.
 *   5. Run `pnpm test` and send one real OTP to a test handset.
 * Transport concerns (timeout, no redirects, response size cap, error
 * classification, logging) are already handled by airtel-client.ts.
 */

export interface AirtelConfig {
  /** Base endpoint from AIRTEL_IQ_API_ENDPOINT (https only, no credentials in the URL). */
  endpoint: string
  username: string
  password: string
  /** Optional account/customer identifier, if the Airtel IQ account requires one. */
  customerId?: string
  entityId: string
  senderId: string
  templateId: string
}

export interface AirtelSendInput {
  config: AirtelConfig
  /** E.164, e.g. +919876543210. Reformat here if Airtel wants national digits or a 91 prefix. */
  recipientE164: string
  /** Fully rendered DLT message with the OTP substituted for {#var#}. Never log this. */
  message: string
  correlationId: string
}

export interface AirtelHttpRequest {
  url: string
  method: "GET" | "POST" | "PUT"
  headers: Record<string, string>
  body?: string
}

export interface AirtelHttpResponse {
  status: number
  headers: Headers
  /** Raw body, capped in size. */
  text: string
  /** Parsed JSON body, or null when the body is empty or not JSON. */
  json: unknown
}

export type AirtelOutcome =
  | { result: "accepted"; providerRef?: string; providerCode?: string }
  | { result: "rejected"; category: OtpErrorCategory; providerCode?: string; message: string; retryable?: boolean }
  /** Response could not be understood: treated as a failure, never as success. */
  | { result: "unknown"; providerCode?: string }

export interface AirtelApiSpec {
  /** Must be true only after the functions below were written from the real Airtel IQ documentation. */
  confirmed: boolean
  requestTimeoutMs?: number
  buildSendRequest(input: AirtelSendInput): AirtelHttpRequest
  /** Called for 2xx responses. */
  interpretSendResponse(response: AirtelHttpResponse): AirtelOutcome
  /** Called for non-2xx responses before generic HTTP classification. Return null to fall back. */
  classifyHttpFailure?(response: AirtelHttpResponse): AirtelOutcome | null
}

export const airtelApiSpec: AirtelApiSpec = {
  confirmed: false,

  buildSendRequest() {
    throw providerError(
      "unconfirmed_spec",
      "Airtel IQ API contract is not confirmed. Write it in lib/otp-auth/providers/airtel-spec.ts from the account documentation.",
    )
  },

  interpretSendResponse() {
    return { result: "unknown" }
  },
}
