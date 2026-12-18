"use client"

import type React from "react"
import { useState } from "react"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { PhoneNumberField } from "@/components/auth/phone-number-field"
import { OtpCodeField, maskPhoneForDisplay } from "@/components/auth/otp-code-field"
import { OtpRequestError, useOtpChallenge } from "@/components/auth/use-otp-challenge"
import { Msg91Captcha } from "@/components/auth/msg91-captcha"
import { isValidIndianMobileInput } from "@/lib/phone"

interface PhoneOtpLoginProps {
  /** Redirects to this path when the verified account has the matching role. */
  preferredRole?: "associate"
  preferredPath?: string
  /** Where the "Register" link goes when the number has no account. */
  registerHref?: string
}

export function PhoneOtpLogin({ preferredRole, preferredPath, registerHref = "/auth/register" }: PhoneOtpLoginProps) {
  const [phone, setPhone] = useState("")
  const [code, setCode] = useState("")
  const [verifying, setVerifying] = useState(false)
  const [error, setError] = useState("")
  const [notRegistered, setNotRegistered] = useState(false)
  const otp = useOtpChallenge("login")

  const sendCode = async () => {
    setError("")
    setNotRegistered(false)
    setCode("")
    try {
      await otp.send(phone)
    } catch (err) {
      setNotRegistered(err instanceof OtpRequestError && err.code === "OTP_NOT_REGISTERED")
      setError(err instanceof Error ? err.message : "Could not send the code.")
    }
  }

  const verify = async (value = code) => {
    if (!otp.challengeId || value.length !== otp.codeLength || verifying) return
    setVerifying(true)
    setError("")
    try {
      const proof = await otp.proof(value)
      const response = await fetch("/api/auth/otp/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ phone, challenge_id: otp.challengeId, ...proof }),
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
          maskedPhone={maskPhoneForDisplay(phone)}
          length={otp.codeLength}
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
          onPhoneChange={(value) => {
            setPhone(value)
            setError("")
            setNotRegistered(false)
          }}
          disabled={otp.sending}
        />
      )}

      {error && (
        <p role="alert" className="rounded-md bg-destructive/10 p-2 text-xs text-destructive">
          {error}
          {notRegistered && (
            <>
              {" "}
              <Link href={registerHref} className="font-semibold underline underline-offset-2">
                Register now
              </Link>
            </>
          )}
        </p>
      )}

      {otp.challengeId ? (
        <Button type="submit" disabled={verifying || code.length !== otp.codeLength} className="h-11 w-full text-sm">
          {verifying ? "Verifying..." : "Verify and sign in"}
        </Button>
      ) : (
        <>
          <Msg91Captcha />
          <Button
            type="submit"
            disabled={otp.sending || !isValidIndianMobileInput(phone) || otp.resendInSeconds > 0}
            className="h-11 w-full text-sm"
          >
            {otp.sending ? "Sending code..." : otp.resendInSeconds > 0 ? `Try again in ${otp.resendInSeconds}s` : "Send OTP"}
          </Button>
        </>
      )}
    </form>
  )
}
