"use client"

import type React from "react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { notify } from "@/lib/notify"
import { WelcomeBenefitDialog } from "@/components/associate/welcome-benefit-dialog"
import { PhoneNumberField } from "@/components/auth/phone-number-field"
import { OtpCodeField, maskPhoneForDisplay } from "@/components/auth/otp-code-field"
import { useOtpChallenge } from "@/components/auth/use-otp-challenge"
import { Msg91Captcha } from "@/components/auth/msg91-captcha"

export default function AssociateRegisterForm() {
  const [formData, setFormData] = useState({
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
    phone_number: "",
    company_name: "",
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [welcomeOpen, setWelcomeOpen] = useState(false)
  const [welcomeAmount, setWelcomeAmount] = useState(5)
  const [otpCode, setOtpCode] = useState("")
  const [redirectTo, setRedirectTo] = useState<string | null>(null)
  const otp = useOtpChallenge("register")

  const sendCode = async () => {
    setError("")
    setOtpCode("")
    try {
      await otp.send(formData.phone_number, { email: formData.email })
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send the code.")
    }
  }

  const finishRegistration = (destination: string) => {
    window.location.href = destination
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")

    if (formData.password !== formData.confirmPassword) {
      setError("Passwords do not match")
      return
    }

    if (formData.password.length < 8) {
      setError("Password must be at least 8 characters")
      return
    }

    if (!otp.challengeId) {
      await sendCode()
      return
    }

    if (otpCode.length !== otp.codeLength) {
      setError(`Enter the ${otp.codeLength}-digit code sent to your mobile number`)
      return
    }

    setLoading(true)

    try {
      const proof = await otp.proof(otpCode)
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          username: formData.username,
          email: formData.email,
          password: formData.password,
          phone_number: formData.phone_number,
          challenge_id: otp.challengeId,
          otp_code: proof.code,
          access_token: proof.access_token,
          company_name: formData.company_name,
          user_type: "associate",
        }),
      })

      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        setOtpCode("")
        throw new Error(data.error || "Registration failed")
      }

      notify.success("Welcome to Land2Land!", {
        description: "Your associate account has been created and your mobile number is verified.",
      })
      const destination = data.redirect || "/associate/dashboard"
      const amount = Number(data.welcome_benefit?.credit_quantity)
      if (data.welcome_benefit?.enabled !== false && Number.isSafeInteger(amount) && amount > 0) {
        setRedirectTo(destination)
        setWelcomeAmount(amount)
        setWelcomeOpen(true)
      } else {
        finishRegistration(destination)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred")
      notify.error("Registration failed", {
        description: err instanceof Error ? err.message : "Please try again.",
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="space-y-1">
        <label htmlFor="company_name" className="text-xs font-medium text-foreground">
          Company / Individual Name
        </label>
        <Input
          id="company_name"
          name="company_name"
          type="text"
          placeholder="Your company or name"
          value={formData.company_name}
          onChange={handleChange}
          className="h-8 text-xs"
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="username" className="text-xs font-medium text-foreground">
          Full Name
        </label>
        <Input
          id="username"
          name="username"
          type="text"
          placeholder="Your full name"
          value={formData.username}
          onChange={handleChange}
          required
          className="h-8 text-xs"
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="email" className="text-xs font-medium text-foreground">
          Email Address
        </label>
        <Input
          id="email"
          name="email"
          type="email"
          placeholder="you@example.com"
          value={formData.email}
          onChange={handleChange}
          required
          className="h-8 text-xs"
        />
      </div>

      <PhoneNumberField
        id="phone"
        size="sm"
        phone={formData.phone_number}
        onPhoneChange={(value) => setFormData((prev) => ({ ...prev, phone_number: value }))}
        disabled={Boolean(otp.challengeId) || otp.sending}
      />

      <div className="space-y-1">
        <label htmlFor="password" className="text-xs font-medium text-foreground">
          Password
        </label>
        <Input
          id="password"
          name="password"
          type="password"
          placeholder="Min. 8 characters"
          value={formData.password}
          onChange={handleChange}
          required
          className="h-8 text-xs"
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="confirmPassword" className="text-xs font-medium text-foreground">
          Confirm Password
        </label>
        <Input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          placeholder="Repeat password"
          value={formData.confirmPassword}
          onChange={handleChange}
          required
          className="h-8 text-xs"
        />
      </div>

      {otp.challengeId && (
        <OtpCodeField
          value={otpCode}
          onChange={(value) => {
            setOtpCode(value)
            setError("")
          }}
          disabled={loading}
            maskedPhone={maskPhoneForDisplay(formData.phone_number)}
            length={otp.codeLength}
            notice={otp.notice}
          resendInSeconds={otp.resendInSeconds}
          sending={otp.sending}
          onResend={() => void sendCode()}
          onChangeNumber={() => {
            otp.reset()
            setOtpCode("")
            setError("")
          }}
        />
      )}

      {error && <p role="alert" className="text-xs text-red-600 bg-red-50 p-2 rounded">{error}</p>}

      {!otp.challengeId && <Msg91Captcha />}

      <Button type="submit" disabled={loading || otp.sending || Boolean(redirectTo)} className="w-full h-8 text-xs">
        {loading
          ? "Creating account..."
          : otp.sending
            ? "Sending code..."
            : otp.challengeId
              ? "Verify and create account"
              : "Send OTP to verify number"}
      </Button>
      <WelcomeBenefitDialog
        open={welcomeOpen}
        onOpenChange={(open) => {
          setWelcomeOpen(open)
          if (!open && redirectTo) finishRegistration(redirectTo)
        }}
      />
    </form>
  )
}
