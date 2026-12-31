"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { MSG91_OTP_LENGTH, retryWidgetOtp, sendWidgetOtp, verifyWidgetOtp, WidgetError } from "./msg91-widget"

const DEFAULT_OTP_LENGTH = 6

export type OtpPurpose = "login" | "register" | "profile" | "enquiry"

export class OtpRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message)
  }
}

/** What the server needs to confirm the number: a typed code, or an MSG91 access token. */
export interface OtpProof {
  code?: string
  access_token?: string
}

interface WidgetInstruction {
  provider: "msg91"
  identifier: string
  send: boolean
  retry: boolean
}

const DELIVERY_NOTICES = {
  accepted: "OTP request submitted successfully. Please check your mobile phone.",
  unknown: "Your OTP is being processed. Please wait a moment before requesting another.",
} as const

const WIDGET_SEND_ERROR = "We could not send the OTP. Please try again in a moment."
const WIDGET_CAPTCHA_ERROR = "Tick the \"I am human\" box above the button, then tap Send OTP again."
const WIDGET_VERIFY_ERROR = "That code is incorrect or has expired. Check it or request a new OTP."
const WIDGET_UNAVAILABLE_ERROR = "The verification service is unavailable right now. Please try again shortly."

function widgetFailureMessage(error: unknown, fallback: string): string {
  if (!(error instanceof WidgetError)) return fallback
  if (error.code === "load_failed" || error.code === "not_configured" || error.code === "timeout") {
    return WIDGET_UNAVAILABLE_ERROR
  }
  if (error.detail && /captcha|human|robot/i.test(error.detail)) return WIDGET_CAPTCHA_ERROR
  if (error.detail && fallback === WIDGET_SEND_ERROR) return `${WIDGET_SEND_ERROR} (${error.detail.replace(/\.$/, "")})`
  return fallback
}

export function useOtpChallenge(purpose: OtpPurpose) {
  const [challengeId, setChallengeId] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [notice, setNotice] = useState("")
  const [codeLength, setCodeLength] = useState(DEFAULT_OTP_LENGTH)
  const [resendAt, setResendAt] = useState(0)
  const [now, setNow] = useState(() => Date.now())
  const inFlight = useRef<Promise<string> | null>(null)
  const widgetRequestId = useRef<string | null>(null)
  const widgetMode = useRef(false)
  const challengePhone = useRef<string | null>(null)

  useEffect(() => {
    if (resendAt <= Date.now()) return
    const timer = window.setInterval(() => {
      const current = Date.now()
      setNow(current)
      if (current >= resendAt) window.clearInterval(timer)
    }, 1000)
    return () => window.clearInterval(timer)
  }, [resendAt])

  const send = useCallback(
    (phone: string, options: { email?: string } = {}): Promise<string> => {
      // A double click or Enter-then-click reuses the request already in flight.
      if (inFlight.current) return inFlight.current

      const request = (async () => {
        setSending(true)
        setNotice("")
        try {
          // A resend for the same number continues the original MSG91 request.
          const resendChallengeId =
            widgetMode.current && challengeId && widgetRequestId.current && challengePhone.current === phone ? challengeId : null

          const response = await fetch("/api/auth/otp/send", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              phone,
              purpose,
              ...(purpose === "register" && options.email?.trim() ? { email: options.email.trim() } : {}),
              ...(resendChallengeId ? { resend_challenge_id: resendChallengeId } : {}),
            }),
          })
          const data = await response.json().catch(() => ({}))
          if (typeof data.retryAfterMs === "number") {
            setResendAt(Date.now() + data.retryAfterMs)
            setNow(Date.now())
          }
          if (!response.ok) {
            throw new OtpRequestError(data.error || "We could not send the OTP. Please try again.", response.status, data.code)
          }

          const widget = data.widget as WidgetInstruction | undefined
          if (widget?.provider === "msg91") {
            widgetMode.current = true
            setCodeLength(MSG91_OTP_LENGTH)
            if (widget.send) {
              try {
                if (widget.retry && widgetRequestId.current) {
                  try {
                    await retryWidgetOtp(widgetRequestId.current)
                  } catch (retryError) {
                    // MSG91 can refuse a retry (for example when the original request has lapsed);
                    // a fresh request for the same number still lands on this challenge.
                    if (!(retryError instanceof WidgetError) || retryError.code !== "rejected") throw retryError
                    widgetRequestId.current = await sendWidgetOtp(widget.identifier)
                  }
                } else {
                  widgetRequestId.current = await sendWidgetOtp(widget.identifier)
                }
              } catch (error) {
                throw new OtpRequestError(widgetFailureMessage(error, WIDGET_SEND_ERROR), 502, "OTP_WIDGET_SEND_FAILED")
              }
            }
          } else {
            widgetMode.current = false
            widgetRequestId.current = null
            setCodeLength(DEFAULT_OTP_LENGTH)
          }

          challengePhone.current = phone
          setChallengeId(data.challenge_id)
          setNotice(data.delivery === "unknown" ? DELIVERY_NOTICES.unknown : DELIVERY_NOTICES.accepted)
          setResendAt(Date.now() + (data.resend_after_ms ?? 45_000))
          setNow(Date.now())
          return data.challenge_id as string
        } finally {
          setSending(false)
          inFlight.current = null
        }
      })()

      inFlight.current = request
      return request
    },
    [purpose, challengeId],
  )

  /**
   * Turns what the user typed into what the server needs. With MSG91 the code
   * is verified by the widget first and the resulting access token is sent;
   * with any other provider the typed code is sent as-is.
   */
  const proof = useCallback(async (code: string): Promise<OtpProof> => {
    if (!widgetMode.current) return { code }
    if (!widgetRequestId.current) {
      throw new OtpRequestError("Please request a new OTP and try again.", 400, "OTP_WIDGET_NO_REQUEST")
    }
    try {
      return { access_token: await verifyWidgetOtp(code, widgetRequestId.current) }
    } catch (error) {
      throw new OtpRequestError(widgetFailureMessage(error, WIDGET_VERIFY_ERROR), 400, "OTP_WIDGET_VERIFY_FAILED")
    }
  }, [])

  const reset = useCallback(() => {
    setChallengeId(null)
    setNotice("")
    widgetRequestId.current = null
    widgetMode.current = false
    challengePhone.current = null
  }, [])

  return {
    challengeId,
    sending,
    notice,
    codeLength,
    send,
    proof,
    reset,
    resendInSeconds: Math.max(0, Math.ceil((resendAt - now) / 1000)),
  }
}
