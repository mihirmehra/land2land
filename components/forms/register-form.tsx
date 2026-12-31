"use client"

import type React from "react"
import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import GoogleSignInButton from "@/components/auth/google-sign-in-button"
import AppleSignInButton from "@/components/auth/apple-sign-in-button"
import { notify } from "@/lib/notify"
import type { UserType } from "@/lib/agreement-links"
import { PhoneNumberField } from "@/components/auth/phone-number-field"
import { OtpCodeField, maskPhoneForDisplay } from "@/components/auth/otp-code-field"
import { useOtpChallenge } from "@/components/auth/use-otp-challenge"
import { Msg91Captcha } from "@/components/auth/msg91-captcha"

export default function RegisterForm() {
  const router = useRouter()
  const [formData, setFormData] = useState({
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
    phone_number: "",
    user_type: "customer",
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [googleError, setGoogleError] = useState("")
  const [appleError, setAppleError] = useState("")
  const [termsAccepted, setTermsAccepted] = useState(false)
  const [otpCode, setOtpCode] = useState("")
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

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleUserTypeChange = (value: string) => {
    setFormData((prev) => ({ ...prev, user_type: value }))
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

    if (!termsAccepted) {
      setError("Accept the Terms of Service and Privacy Policy to create an account")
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
          user_type: formData.user_type,
        }),
      })

      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        setOtpCode("")
        throw new Error(data.error || "Registration failed")
      }

      notify.success("Welcome to Land2Land!", {
        description: "Your account has been created and your mobile number is verified.",
      })
      window.location.href = data.redirect || "/"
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
        <label htmlFor="username" className="text-xs font-medium text-foreground">
          Username
        </label>
        <Input
          id="username"
          name="username"
          type="text"
          placeholder="john_smith"
          value={formData.username}
          onChange={handleChange}
          required
          className="h-8 text-xs"
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="email" className="text-xs font-medium text-foreground">
          Email
        </label>
        <Input
          id="email"
          name="email"
          type="email"
          placeholder="your@email.com"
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
        <label htmlFor="userType" className="text-xs font-medium text-foreground">
          Account Type
        </label>
        <Select value={formData.user_type} onValueChange={handleUserTypeChange}>
          <SelectTrigger className="h-8 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="customer">Buyer/Renter</SelectItem>
            <SelectItem value="associate">Associate/Seller</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1">
        <label htmlFor="password" className="text-xs font-medium text-foreground">
          Password
        </label>
        <Input
          id="password"
          name="password"
          type="password"
          placeholder="At least 8 characters"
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
          placeholder="Confirm password"
          value={formData.confirmPassword}
          onChange={handleChange}
          required
          className="h-8 text-xs"
        />
      </div>


      <div className="flex items-start gap-2 text-xs text-muted-foreground">
        <input
          id="signup-terms"
          type="checkbox"
          checked={termsAccepted}
          onChange={(event) => {
            setTermsAccepted(event.target.checked)
            setError("")
          }}
          required
          aria-describedby="signup-terms-links"
          className="mt-0.5 size-4 shrink-0 accent-primary"
        />
        <div className="flex flex-col gap-1">
          <label htmlFor="signup-terms" className="font-medium text-foreground">
            I agree to the Terms of Service and Privacy Policy.
          </label>
          <p id="signup-terms-links">
            Read the <Link href="/terms-and-conditions" className="font-medium text-primary underline underline-offset-2">Terms of Service</Link> and <Link href="/privacy-policy" className="font-medium text-primary underline underline-offset-2">Privacy Policy</Link>.
          </p>
        </div>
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
      {googleError && <p role="alert" className="text-xs text-red-600 bg-red-50 p-2 rounded">{googleError}</p>}

      {!otp.challengeId && <Msg91Captcha />}

      <Button type="submit" disabled={loading || otp.sending} className="w-full h-8 text-xs">
        {loading
          ? "Creating account..."
          : otp.sending
            ? "Sending code..."
            : otp.challengeId
              ? "Verify and create account"
              : "Send OTP to verify number"}
      </Button>

      <div className="relative my-4">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-border" />
        </div>
        <div className="relative flex justify-center text-xs">
          <span className="bg-background px-2 text-muted-foreground">Or continue with</span>
        </div>
      </div>

            <GoogleSignInButton
              mode="register"
              disabled={!termsAccepted}
              initialUserType={formData.user_type === "associate" ? "associate" : "customer"}
        onError={(err) => {
          setGoogleError(err)
          setError("")
        }}
      />
            <AppleSignInButton
              mode="register"
              disabled={!termsAccepted}
              initialUserType={formData.user_type === "associate" ? "associate" : "customer"}
        onError={(err) => {
          setAppleError(err)
          setError("")
        }}
      />
      {appleError && <p role="alert" className="text-xs text-red-600 bg-red-50 p-2 rounded">{appleError}</p>}

    </form>
  )
}
