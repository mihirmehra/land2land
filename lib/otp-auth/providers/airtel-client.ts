import { logOtpEvent, sanitizeLogText } from "../log"
import type { AirtelApiSpec, AirtelConfig, AirtelHttpResponse, AirtelOutcome } from "./airtel-spec"
import { PROVIDER_TIMEOUT_MS, providerError, type OtpErrorCategory, type OtpSendResult } from "./types"

const MAX_RESPONSE_BYTES = 16 * 1024

/** Connection failures where the request provably never reached the provider. */
const NOT_SENT_CODES = new Set([
  "ENOTFOUND",
  "EAI_AGAIN",
  "ECONNREFUSED",
  "ENETUNREACH",
  "EHOSTUNREACH",
  "CERT_HAS_EXPIRED",
  "DEPTH_ZERO_SELF_SIGNED_CERT",
  "UNABLE_TO_VERIFY_LEAF_SIGNATURE",
  "ERR_TLS_CERT_ALTNAME_INVALID",
])

function errorCode(error: unknown): string | undefined {
  const cause = (error as { cause?: { code?: unknown } } | null)?.cause
  const code = cause?.code ?? (error as { code?: unknown } | null)?.code
  return typeof code === "string" ? code : undefined
}

function isTimeout(error: unknown): boolean {
  const name = (error as { name?: string } | null)?.name
  return name === "TimeoutError" || name === "AbortError"
}

function classifyStatus(status: number): { category: OtpErrorCategory; retryable: boolean; ambiguous: boolean } {
  if (status === 401) return { category: "authentication", retryable: false, ambiguous: false }
  if (status === 403) return { category: "authorization", retryable: false, ambiguous: false }
  if (status === 404) return { category: "configuration", retryable: false, ambiguous: false }
  if (status === 408 || status === 504) return { category: "timeout", retryable: true, ambiguous: true }
  if (status === 429) return { category: "rate_limit", retryable: true, ambiguous: false }
  if (status >= 500) return { category: "provider_unavailable", retryable: true, ambiguous: false }
  if (status >= 300 && status < 400) return { category: "configuration", retryable: false, ambiguous: false }
  return { category: "provider_rejected", retryable: false, ambiguous: false }
}

async function readCapped(response: Response): Promise<string> {
  const text = await response.text()
  return text.length > MAX_RESPONSE_BYTES ? text.slice(0, MAX_RESPONSE_BYTES) : text
}

function parseJson(text: string): unknown {
  if (!text.trim()) return null
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

/**
 * Sends one OTP SMS through the Airtel IQ spec. Always resolves to an accepted
 * result or throws an OtpProviderError carrying a category; it never reports
 * success for a response it could not positively recognise.
 */
export async function sendViaAirtel(options: {
  spec: AirtelApiSpec
  config: AirtelConfig
  recipientE164: string
  message: string
  correlationId: string
  fetchImpl?: typeof fetch
}): Promise<OtpSendResult> {
  const { spec, config, recipientE164, message, correlationId } = options
  const doFetch = options.fetchImpl ?? fetch
  const started = Date.now()
  const base = { correlationId, provider: "airtel", phoneE164: recipientE164 }

  if (!spec.confirmed) {
    throw providerError("unconfirmed_spec", "Airtel IQ API contract is not confirmed.")
  }

  const request = spec.buildSendRequest({ config, recipientE164, message, correlationId })
  const target = new URL(request.url)
  if (target.protocol !== "https:" || target.origin !== new URL(config.endpoint).origin) {
    throw providerError("configuration", "Airtel request URL must be https and on the configured endpoint origin.")
  }

  let response: Response
  try {
    response = await doFetch(request.url, {
      method: request.method,
      headers: request.headers,
      body: request.body,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(spec.requestTimeoutMs ?? PROVIDER_TIMEOUT_MS),
    })
  } catch (error) {
    const durationMs = Date.now() - started
    if (isTimeout(error)) {
      logOtpEvent({ ...base, event: "otp.airtel.timeout", level: "warn", category: "timeout", ambiguous: true, durationMs })
      throw providerError("timeout", "Airtel IQ did not respond in time.", { retryable: true, ambiguous: true })
    }
    const code = errorCode(error)
    const notSent = code ? NOT_SENT_CODES.has(code) : false
    logOtpEvent({
      ...base,
      event: "otp.airtel.network_error",
      level: "warn",
      category: "network",
      ambiguous: !notSent,
      providerCode: code,
      durationMs,
    })
    throw providerError("network", "Could not reach Airtel IQ.", { retryable: true, ambiguous: !notSent, providerCode: code })
  }

  const text = await readCapped(response).catch(() => "")
  const parsed: AirtelHttpResponse = { status: response.status, headers: response.headers, text, json: parseJson(text) }
  const durationMs = Date.now() - started

  let outcome: AirtelOutcome
  const safeCode = (code?: string) => (code ? sanitizeLogText(code, 64) || undefined : undefined)
  if (response.status < 200 || response.status >= 300) {
    outcome = spec.classifyHttpFailure?.(parsed) ?? {
      result: "rejected",
      ...classifyStatus(response.status),
      message: `HTTP ${response.status}`,
    }
  } else if (!text.trim()) {
    outcome = { result: "unknown" }
  } else {
    outcome = spec.interpretSendResponse(parsed)
  }

  if (outcome.result === "accepted") {
    logOtpEvent({
      ...base,
      event: "otp.airtel.accepted",
      httpStatus: response.status,
      providerCode: outcome.providerCode,
      providerRef: outcome.providerRef,
      deliveryState: "PROVIDER_ACCEPTED",
      durationMs,
    })
    return { providerRef: outcome.providerRef, deliveryState: "PROVIDER_ACCEPTED" }
  }

  if (outcome.result === "rejected") {
    const status = classifyStatus(response.status)
    logOtpEvent({
      ...base,
      event: "otp.airtel.rejected",
      level: "warn",
      httpStatus: response.status,
      providerCode: outcome.providerCode,
      category: outcome.category,
      retryable: outcome.retryable ?? status.retryable,
      detail: sanitizeLogText(outcome.message),
      durationMs,
    })
    throw providerError(outcome.category, "Airtel IQ rejected the request.", {
      httpStatus: response.status,
      providerCode: safeCode(outcome.providerCode),
      retryable: outcome.retryable ?? status.retryable,
      ambiguous: response.status === 408 || response.status === 504,
    })
  }

  logOtpEvent({
    ...base,
    event: "otp.airtel.unrecognised_response",
    level: "warn",
    httpStatus: response.status,
    providerCode: outcome.providerCode,
    category: "malformed_response",
    durationMs,
  })
  throw providerError("malformed_response", "Airtel IQ returned a response that could not be recognised.", {
    httpStatus: response.status,
    providerCode: safeCode(outcome.providerCode),
  })
}
