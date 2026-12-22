"use client"

import type React from "react"
import { useState } from "react"
import { CheckCircle2, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { PhoneNumberField } from "@/components/auth/phone-number-field"
import { OtpCodeField, maskPhoneForDisplay } from "@/components/auth/otp-code-field"
import { useOtpChallenge } from "@/components/auth/use-otp-challenge"
import { Msg91Captcha } from "@/components/auth/msg91-captcha"
import { isValidIndianMobileInput } from "@/lib/phone"

export type VerifiedEnquiryTarget =
  | { source: "property_detail"; propertyId: string }
  | { source: "digital_showcase"; showcaseSlug: string }

interface VerifiedEnquiryFormProps {
  target: VerifiedEnquiryTarget
  propertyName?: string
  /** Called once the enquiry has been saved. */
  onSuccess?: () => void
  idPrefix?: string
}

/**
 * One enquiry workflow for the property page and the digital showcase: details,
 * MSG91 OTP, then a single submit. It never creates an account or a session.
 */
export function VerifiedEnquiryForm({ target, propertyName, onSuccess, idPrefix = "enquiry" }: VerifiedEnquiryFormProps) {
  const [name, setName] = useState("")
  const [phone, setPhone] = useState("")
  const [email, setEmail] = useState("")
  const [message, setMessage] = useState("")
  const [consent, setConsent] = useState(false)
  const [honeypot, setHoneypot] = useState("")
  const [code, setCode] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState("")
  const otp = useOtpChallenge("enquiry")

  const detailsReady = name.trim().length >= 2 && isValidIndianMobileInput(phone) && consent && (!email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))

  const sendCode = async () => {
    setError("")
    setCode("")
    try {
      await otp.send(phone)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the code.")
    }
  }

  const verifyAndSubmit = async (value = code) => {
    if (!otp.challengeId || value.length !== otp.codeLength || submitting) return
    setSubmitting(true)
    setError("")
    try {
      const proof = await otp.proof(value)
      const response = await fetch("/api/enquiries/verified", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(target.source === "digital_showcase"
            ? { source: "digital_showcase", showcase_slug: target.showcaseSlug }
            : { source: "property_detail", property_id: target.propertyId }),
          name,
          phone,
          email,
          message,
          consent,
          website: honeypot,
          challenge_id: otp.challengeId,
          ...proof,
        }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || "We could not submit your enquiry. Please try again.")
      setDone(true)
      onSuccess?.()
    } catch (err) {
      setCode("")
      setError(err instanceof Error ? err.message : "We could not submit your enquiry. Please try again.")
    } finally {
      setSubmitting(false)
    }
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    if (otp.challengeId) void verifyAndSubmit()
    else if (detailsReady) void sendCode()
  }

  if (done) {
    return (
      <div role="status" className="flex flex-col items-center gap-3 py-6 text-center">
        <CheckCircle2 className="h-10 w-10 text-primary" aria-hidden="true" />
        <h3 className="text-lg font-semibold text-foreground">Enquiry received</h3>
        <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
          Thank you{name ? `, ${name.split(" ")[0]}` : ""}. The property team will contact you on your verified number
          {propertyName ? ` about ${propertyName}` : ""} shortly.
        </p>
      </div>
    )
  }

  const verifying = Boolean(otp.challengeId)

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${idPrefix}-name`} className="text-sm font-medium text-foreground">
          Your name <span className="text-destructive">*</span>
        </label>
        <Input
          id={`${idPrefix}-name`}
          value={name}
          onChange={(event) => setName(event.target.value)}
          autoComplete="name"
          maxLength={80}
          disabled={verifying || submitting}
          className="h-11"
        />
      </div>

      {verifying ? (
        <OtpCodeField
          value={code}
          onChange={(value) => {
            setCode(value)
            setError("")
          }}
          onComplete={(value) => void verifyAndSubmit(value)}
          disabled={submitting}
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
        <>
          <PhoneNumberField
            id={`${idPrefix}-phone`}
            phone={phone}
            onPhoneChange={(value) => {
              setPhone(value)
              setError("")
            }}
            disabled={otp.sending}
          />
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${idPrefix}-email`} className="text-sm font-medium text-foreground">
              Email <span className="text-xs font-normal text-muted-foreground">(optional)</span>
            </label>
            <Input
              id={`${idPrefix}-email`}
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              maxLength={120}
              className="h-11"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${idPrefix}-message`} className="text-sm font-medium text-foreground">
              Message <span className="text-xs font-normal text-muted-foreground">(optional)</span>
            </label>
            <Textarea
              id={`${idPrefix}-message`}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              rows={3}
              maxLength={1000}
              placeholder="Tell us what you would like to know."
            />
          </div>
          <div className="flex items-start gap-2.5">
            <Checkbox
              id={`${idPrefix}-consent`}
              checked={consent}
              onCheckedChange={(value) => setConsent(value === true)}
              className="mt-0.5"
            />
            <label htmlFor={`${idPrefix}-consent`} className="text-xs leading-relaxed text-muted-foreground">
              I agree to be contacted about this property by Land2Land and the listing agent.
            </label>
          </div>
        </>
      )}

      {/* Hidden from people; bots tend to fill every field. */}
      <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
        <label htmlFor={`${idPrefix}-website`}>Website</label>
        <input
          id={`${idPrefix}-website`}
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(event) => setHoneypot(event.target.value)}
        />
      </div>

      {error && (
        <p role="alert" className="rounded-md bg-destructive/10 p-2.5 text-xs text-destructive">
          {error}
        </p>
      )}

      {verifying ? (
        <Button type="submit" disabled={submitting || code.length !== otp.codeLength} className="h-11 w-full text-sm">
          {submitting ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
              Submitting...
            </>
          ) : (
            "Verify and submit enquiry"
          )}
        </Button>
      ) : (
        <>
          <Msg91Captcha />
          <Button
            type="submit"
            disabled={otp.sending || !detailsReady || otp.resendInSeconds > 0}
            className="h-11 w-full text-sm"
          >
            {otp.sending ? "Sending code..." : otp.resendInSeconds > 0 ? `Try again in ${otp.resendInSeconds}s` : "Send OTP to verify"}
          </Button>
          <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
            We verify your number once so only genuine enquiries reach the agent. No account is created.
          </p>
        </>
      )}
    </form>
  )
}
