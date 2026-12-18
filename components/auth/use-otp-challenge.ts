"use client"

import { useCallback, useEffect, useRef, useState } from "react"

export type OtpPurpose = "login" | "register"

export class OtpRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message)
  }
}

const DELIVERY_NOTICES = {
  accepted: "OTP request submitted successfully. Please check your mobile phone.",
  unknown: "Your OTP is being processed. Please wait a moment before requesting another.",
} as const

export function useOtpChallenge(purpose: OtpPurpose) {
  const [challengeId, setChallengeId] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [notice, setNotice] = useState("")
  const [resendAt, setResendAt] = useState(0)
  const [now, setNow] = useState(() => Date.now())
  const inFlight = useRef<Promise<string> | null>(null)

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
    (phone: string, countryCode: string): Promise<string> => {
      // A double click or Enter-then-click reuses the request already in flight.
      if (inFlight.current) return inFlight.current

      const request = (async () => {
        setSending(true)
        setNotice("")
        try {
          const response = await fetch("/api/auth/otp/send", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ phone, country_code: countryCode, purpose }),
          })
          const data = await response.json().catch(() => ({}))
          if (typeof data.retryAfterMs === "number") {
            setResendAt(Date.now() + data.retryAfterMs)
            setNow(Date.now())
          }
          if (!response.ok) {
            throw new OtpRequestError(data.error || "We could not send the OTP. Please try again.", response.status, data.code)
          }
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
    [purpose],
  )

  const reset = useCallback(() => {
    setChallengeId(null)
    setNotice("")
  }, [])

  return {
    challengeId,
    sending,
    notice,
    send,
    reset,
    resendInSeconds: Math.max(0, Math.ceil((resendAt - now) / 1000)),
  }
}
