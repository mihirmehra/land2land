import { OtpProviderError } from "./providers/types"
import { logOtpEvent } from "./log"

export type OtpErrorCode =
  | "OTP_INVALID_REQUEST"
  | "OTP_INVALID_PHONE"
  | "OTP_UNSUPPORTED_COUNTRY"
  | "OTP_ALREADY_REGISTERED"
  | "OTP_PHONE_IN_USE"
  | "OTP_EMAIL_REGISTERED"
  | "OTP_NOT_REGISTERED"
  | "OTP_ACCOUNT_DELETED"
  | "OTP_ACCOUNT_DEACTIVATED"
  | "OTP_ACCOUNT_SUSPENDED"
  | "OTP_PASSWORD_ONLY"
  | "OTP_PHONE_AMBIGUOUS"
  | "OTP_COOLDOWN"
  | "OTP_RATE_LIMITED"
  | "OTP_INVALID_FORMAT"
  | "OTP_INCORRECT"
  | "OTP_EXPIRED"
  | "OTP_ALREADY_USED"
  | "OTP_SUPERSEDED"
  | "OTP_TOO_MANY_ATTEMPTS"
  | "OTP_INVALID_CHALLENGE"
  | "OTP_TOKEN_INVALID"
  | "OTP_RESEND_LIMIT"
  | "OTP_NOT_ELIGIBLE"
  | "OTP_PROVIDER_NOT_CONFIGURED"
  | "OTP_PROVIDER_UNAVAILABLE"
  | "OTP_SEND_FAILED"
  | "OTP_INTERNAL"

/** User-safe copy. Nothing here names a provider, a credential or an internal reason. */
export const OTP_MESSAGES: Record<OtpErrorCode, string> = {
  OTP_INVALID_REQUEST: "Invalid request.",
  OTP_INVALID_PHONE: "Enter a valid mobile number.",
  OTP_UNSUPPORTED_COUNTRY: "OTP is currently available for Indian (+91) mobile numbers only.",
  OTP_ALREADY_REGISTERED: "This mobile number is already registered. Please log in instead.",
  OTP_PHONE_IN_USE: "This mobile number is already linked to another account.",
  OTP_EMAIL_REGISTERED: "This email address is already registered. Please log in instead.",
  OTP_NOT_REGISTERED: "This mobile number is not registered. Please create an account first.",
  OTP_ACCOUNT_DELETED: "The account linked to this mobile number has been deleted. Please register again to create a new account.",
  OTP_ACCOUNT_DEACTIVATED: "This account has been deactivated. Please contact support to reactivate it.",
  OTP_ACCOUNT_SUSPENDED: "This account has been suspended. Please contact support for help.",
  OTP_PASSWORD_ONLY: "This account cannot sign in with an OTP. Please log in with your email and password.",
  OTP_PHONE_AMBIGUOUS: "This mobile number is linked to more than one account. Please log in with your email and password.",
  OTP_COOLDOWN: "Please wait before requesting another code.",
  OTP_RATE_LIMITED: "Too many requests. Please try again later.",
  OTP_INVALID_FORMAT: "Enter the 6-digit OTP.",
  OTP_INCORRECT: "Incorrect OTP. Please try again.",
  OTP_EXPIRED: "This OTP has expired. Please request a new one.",
  OTP_ALREADY_USED: "This OTP has already been used. Please request a new one.",
  OTP_SUPERSEDED: "A newer OTP was requested. Please use the latest OTP or request a new one.",
  OTP_TOO_MANY_ATTEMPTS: "Too many incorrect attempts. Please request a new OTP.",
  OTP_INVALID_CHALLENGE: "This verification session is no longer valid. Please request a new OTP.",
  OTP_TOKEN_INVALID: "We could not confirm your OTP. Enter it again or request a new one.",
  OTP_RESEND_LIMIT: "You have reached the resend limit. Change the number or try again later.",
  OTP_NOT_ELIGIBLE: "We could not sign you in with this number. Try another sign-in method.",
  OTP_PROVIDER_NOT_CONFIGURED: "Phone verification is temporarily unavailable. Please try again later or sign in another way.",
  OTP_PROVIDER_UNAVAILABLE: "OTP service is temporarily unavailable. Please try again shortly.",
  OTP_SEND_FAILED: "We could not send the OTP. Please try again.",
  OTP_INTERNAL: "Something went wrong. Please try again.",
}

export class OtpError extends Error {
  readonly code: OtpErrorCode
  readonly retryAfterMs?: number
  readonly attemptsRemaining?: number

  constructor(
    message: string,
    readonly status: number,
    options: { code?: OtpErrorCode; retryAfterMs?: number; attemptsRemaining?: number } = {},
  ) {
    super(message)
    this.name = "OtpError"
    this.code = options.code ?? "OTP_INVALID_REQUEST"
    this.retryAfterMs = options.retryAfterMs
    this.attemptsRemaining = options.attemptsRemaining
  }
}

export function otpError(
  code: OtpErrorCode,
  status: number,
  options: { retryAfterMs?: number; attemptsRemaining?: number } = {},
) {
  return new OtpError(OTP_MESSAGES[code], status, { ...options, code })
}

/** Maps a provider failure onto the code, HTTP status and copy shown to the user. */
export function describeProviderError(error: OtpProviderError): { code: OtpErrorCode; status: number } {
  switch (error.category) {
    case "configuration":
    case "unconfirmed_spec":
      return { code: "OTP_PROVIDER_NOT_CONFIGURED", status: 503 }
    case "authentication":
    case "authorization":
    case "dlt":
    case "rate_limit":
    case "provider_unavailable":
    case "network":
    case "timeout":
    case "malformed_response":
      return { code: "OTP_PROVIDER_UNAVAILABLE", status: 503 }
    default:
      return { code: "OTP_SEND_FAILED", status: 502 }
  }
}

export function otpErrorResponse(error: unknown, requestId?: string) {
  const headers: Record<string, string> = {}
  if (requestId) headers["X-Request-Id"] = requestId

  if (error instanceof OtpError) {
    if (error.retryAfterMs) headers["Retry-After"] = String(Math.ceil(error.retryAfterMs / 1000))
    return Response.json(
      {
        error: error.message,
        code: error.code,
        retryAfterMs: error.retryAfterMs ?? null,
        ...(error.attemptsRemaining !== undefined ? { attemptsRemaining: error.attemptsRemaining } : {}),
        ...(requestId ? { request_id: requestId } : {}),
      },
      { status: error.status, headers },
    )
  }

  if (error instanceof OtpProviderError) {
    const { code, status } = describeProviderError(error)
    return Response.json(
      { error: OTP_MESSAGES[code], code, ...(requestId ? { request_id: requestId } : {}) },
      { status, headers },
    )
  }

  logOtpEvent({
    event: "otp.unexpected_error",
    level: "error",
    correlationId: requestId,
    detail: error instanceof Error ? error.message : "unknown",
  })
  return Response.json(
    { error: OTP_MESSAGES.OTP_INTERNAL, code: "OTP_INTERNAL", ...(requestId ? { request_id: requestId } : {}) },
    { status: 500, headers },
  )
}
