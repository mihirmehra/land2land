"use client"

import { useCallback, useEffect, useState } from "react"

export type OtpPurpose = "login" | "register"

export class OtpRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}

export function useOtpChallenge(purpose: OtpPurpose) {
  const [challengeId, setChallengeId] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [resendAt, setResendAt] = useState(0)
  const [now, setNow] = useState(() => Date.now())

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
    async (phone: string, countryCode: string) => {
      setSending(true)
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
        if (!response.ok) throw new OtpRequestError(data.error || "Could not send the code.", response.status)
        setChallengeId(data.challenge_id)
        setResendAt(Date.now() + (data.resend_after_ms ?? 45_000))
        setNow(Date.now())
        return data.challenge_id as string
      } finally {
        setSending(false)
      }
    },
    [purpose],
  )

  const reset = useCallback(() => setChallengeId(null), [])

  return {
    challengeId,
    sending,
    send,
    reset,
    resendInSeconds: Math.max(0, Math.ceil((resendAt - now) / 1000)),
  }
}
