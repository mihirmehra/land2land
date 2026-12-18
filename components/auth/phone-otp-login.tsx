"use client"

import type React from "react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { PhoneNumberField } from "@/components/auth/phone-number-field"
import { OtpCodeField, maskPhoneForDisplay } from "@/components/auth/otp-code-field"
import { useOtpChallenge } from "@/components/auth/use-otp-challenge"

interface PhoneOtpLoginProps {
  /** Redirects to this path when the verified account has the matching role. */
  preferredRole?: "associate"
  preferredPath?: string
}

export function PhoneOtpLogin({ preferredRole, preferredPath }: PhoneOtpLoginProps) {
  const [phone, setPhone] = useState("")
  const [countryCode, setCountryCode] = useState("91")
  const [code, setCode] = useState("")
  const [verifying, setVerifying] = useState(false)
  const [error, setError] = useState("")
  const otp = useOtpChallenge("login")

  const sendCode = async () => {
    setError("")
    setCode("")
    try {
      await otp.send(phone, countryCode)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the code.")
    }
  }

  const verify = async (value = code) => {
    if (!otp.challengeId || value.length !== 6 || verifying) return
    setVerifying(true)
    setError("")
    try {
      const response = await fetch("/api/auth/otp/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ phone, country_code: countryCode, challenge_id: otp.challengeId, code: value }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || "Could not verify the code.")

      const destination =
        preferredRole && data.user?.user_type === preferredRole && preferredPath ? preferredPath : data.redirect
      // Hard navigation so the new auth cookie is sent on a fresh request.
      window.location.href = destination || "/"
    } catch (err) {
      setCode("")
      setError(err instanceof Error ? err.message : "Could not verify the code.")
      setVerifying(false)
    }
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    if (otp.challengeId) void verify()
    else void sendCode()
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      {otp.challengeId ? (
        <OtpCodeField
          value={code}
          onChange={(value) => {
            setCode(value)
            setError("")
          }}
          onComplete={(value) => void verify(value)}
          disabled={verifying}
          maskedPhone={maskPhoneForDisplay(countryCode, phone)}
          notice={otp.notice}
          resendInSeconds={otp.resendInSeconds}
          sending={otp.sending}
          onResend={() => void sendCode()}
          onChangeNumber={() => {
            otp.reset()
            setCode("")
            setError("")
          }}
        />
      ) : (
        <PhoneNumberField
          id="login-phone"
          phone={phone}
          countryCode={countryCode}
          onPhoneChange={(value) => {
            setPhone(value)
            setError("")
          }}
          onCountryCodeChange={setCountryCode}
          disabled={otp.sending}
        />
      )}

      {error && (
        <p role="alert" className="rounded-md bg-destructive/10 p-2 text-xs text-destructive">
          {error}
        </p>
      )}

      {otp.challengeId ? (
        <Button type="submit" disabled={verifying || code.length !== 6} className="h-11 w-full text-sm">
          {verifying ? "Verifying..." : "Verify and sign in"}
        </Button>
      ) : (
        <Button
          type="submit"
          disabled={otp.sending || phone.replace(/\D/g, "").length < 7 || otp.resendInSeconds > 0}
          className="h-11 w-full text-sm"
        >
          {otp.sending ? "Sending code..." : otp.resendInSeconds > 0 ? `Try again in ${otp.resendInSeconds}s` : "Send OTP"}
        </Button>
      )}
    </form>
  )
}
