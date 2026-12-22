"use client"

import type React from "react"
import { useState } from "react"
import { CheckCircle2, Phone } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PhoneNumberField } from "@/components/auth/phone-number-field"
import { OtpCodeField, maskPhoneForDisplay } from "@/components/auth/otp-code-field"
import { useOtpChallenge } from "@/components/auth/use-otp-challenge"
import { Msg91Captcha } from "@/components/auth/msg91-captcha"
import { isValidIndianMobileInput, sanitizeIndianMobileInput } from "@/lib/phone"

interface ProfilePhoneFieldProps {
  /** The number currently saved on the account (may be empty). */
  currentPhone: string
  verified?: boolean
  /** Called with the new 10-digit number once it has been verified and saved. */
  onChanged: (phone: string) => void
}

export function ProfilePhoneField({ currentPhone, verified = false, onChanged }: ProfilePhoneFieldProps) {
  const [editing, setEditing] = useState(false)
  const [phone, setPhone] = useState("")
  const [code, setCode] = useState("")
  const [verifying, setVerifying] = useState(false)
  const [error, setError] = useState("")
  const [saved, setSaved] = useState(false)
  const otp = useOtpChallenge("profile")

  const saveable = sanitizeIndianMobileInput(currentPhone)

  const close = () => {
    otp.reset()
    setEditing(false)
    setPhone("")
    setCode("")
    setError("")
  }

  const sendCode = async () => {
    setError("")
    setCode("")
    setSaved(false)
    try {
      await otp.send(phone)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the code.")
    }
  }

  const verify = async (value = code) => {
    if (!otp.challengeId || value.length !== otp.codeLength || verifying) return
    setVerifying(true)
    setError("")
    try {
      const proof = await otp.proof(value)
      const response = await fetch("/api/user/phone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ phone, challenge_id: otp.challengeId, ...proof }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || "Could not verify the code.")

      onChanged(data.phone_number || sanitizeIndianMobileInput(phone))
      setSaved(true)
      close()
    } catch (err) {
      setCode("")
      setError(err instanceof Error ? err.message : "Could not verify the code.")
    } finally {
      setVerifying(false)
    }
  }

  const submit = () => {
    if (otp.challengeId) void verify()
    else if (isValidIndianMobileInput(phone) && !otp.sending && otp.resendInSeconds <= 0) void sendCode()
  }

  // This field lives inside each profile page's own <form>, so it must not render a nested form.
  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Enter" || event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return
    if (!(event.target instanceof HTMLInputElement)) return
    event.preventDefault()
    submit()
  }

  if (!editing) {
    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3 rounded-md border border-input bg-background px-3 py-2">
          <span className="flex items-center gap-2 text-sm text-foreground">
            <Phone className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            {saveable ? `+91 ${saveable}` : "No phone number added"}
            {saveable && verified && (
              <span className="flex items-center gap-1 text-xs text-primary">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Verified
              </span>
            )}
          </span>
          <Button type="button" variant="outline" size="sm" onClick={() => setEditing(true)}>
            {saveable ? "Change number" : "Add number"}
          </Button>
        </div>
        {saved && (
          <p role="status" className="text-xs text-primary">
            Phone number updated and verified.
          </p>
        )}
      </div>
    )
  }

  return (
    <div onKeyDown={handleKeyDown} className="flex flex-col gap-3 rounded-md border border-input p-3">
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
          id="profile-phone"
          label="New mobile number"
          phone={phone}
          onPhoneChange={(value) => {
            setPhone(value)
            setError("")
          }}
          disabled={otp.sending}
        />
      )}

      {error && (
        <p role="alert" className="rounded-md bg-destructive/10 p-2 text-xs text-destructive">
          {error}
        </p>
      )}

      {!otp.challengeId && <Msg91Captcha />}

      <div className="flex items-center gap-2">
        {otp.challengeId ? (
          <Button type="button" onClick={() => void verify()} disabled={verifying || code.length !== otp.codeLength}>
            {verifying ? "Verifying..." : "Verify and save"}
          </Button>
        ) : (
          <Button
            type="button"
            onClick={submit}
            disabled={otp.sending || !isValidIndianMobileInput(phone) || otp.resendInSeconds > 0}
          >
            {otp.sending ? "Sending..." : "Send OTP"}
          </Button>
        )}
        <Button type="button" variant="ghost" onClick={close} disabled={verifying}>
          Cancel
        </Button>
      </div>
    </div>
  )
}
