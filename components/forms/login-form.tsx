"use client"

import type React from "react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import GoogleSignInButton from "@/components/auth/google-sign-in-button"
import AppleSignInButton from "@/components/auth/apple-sign-in-button"
import { PhoneOtpLogin } from "@/components/auth/phone-otp-login"

export default function LoginForm() {
  const [method, setMethod] = useState<"phone" | "email">("phone")
  const [formData, setFormData] = useState({ email: "", password: "" })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [googleError, setGoogleError] = useState("")
  const [appleError, setAppleError] = useState("")

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError("")

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(formData),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || "Login failed")
      }

      const data = await response.json()
      // Hard navigation so the browser sends the new auth cookie on a fresh request,
      // bypassing any stale Next.js RSC cache that could resolve to the wrong dashboard.
      if (data.user.user_type === "associate") {
        window.location.href = "/associate/dashboard"
      } else if (data.user.user_type === "admin") {
        window.location.href = "/admin/dashboard"
      } else {
        window.location.href = "/buyer"
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {method === "phone" ? (
        <PhoneOtpLogin />
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="email" className="text-sm font-medium text-foreground">
              Email
            </label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="your@email.com"
              value={formData.email}
              onChange={handleChange}
              required
              className="h-11 text-sm"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="password" className="text-sm font-medium text-foreground">
              Password
            </label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={formData.password}
              onChange={handleChange}
              required
              className="h-11 text-sm"
            />
          </div>

          {error && <p role="alert" className="text-xs text-red-600 bg-red-50 p-2 rounded">{error}</p>}

          <Button type="submit" disabled={loading} className="w-full h-11 text-sm">
            {loading ? "Signing in..." : "Sign In"}
          </Button>
        </form>
      )}

      <button
        type="button"
        onClick={() => {
          setMethod(method === "phone" ? "email" : "phone")
          setError("")
        }}
        className="self-center text-xs font-medium text-primary underline-offset-2 hover:underline"
      >
        {method === "phone" ? "Use email and password instead" : "Sign in with mobile OTP instead"}
      </button>

      {googleError && <p role="alert" className="text-xs text-red-600 bg-red-50 p-2 rounded">{googleError}</p>}

      <div className="relative my-2">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-border" />
        </div>
        <div className="relative flex justify-center text-xs">
          <span className="bg-background px-2 text-muted-foreground">Or continue with</span>
        </div>
      </div>

      <GoogleSignInButton
        mode="login"
        onError={(err) => {
          setGoogleError(err)
          setError("")
        }}
      />
      <AppleSignInButton
        mode="login"
        onError={(err) => {
          setAppleError(err)
          setError("")
        }}
      />
      {appleError && <p role="alert" className="text-xs text-red-600 bg-red-50 p-2 rounded">{appleError}</p>}
    </div>
  )
}
