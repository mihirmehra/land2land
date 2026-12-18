"use client"

import type React from "react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PhoneOtpLogin } from "@/components/auth/phone-otp-login"

function associateNextPath() {
  if (typeof window === "undefined") return "/associate/dashboard"
  const requestedPath = new URLSearchParams(window.location.search).get("next")
  return requestedPath === "/associate/profile" ? requestedPath : "/associate/dashboard"
}

export default function AssociateLoginForm() {
  const [method, setMethod] = useState<"phone" | "email">("phone")
  const [formData, setFormData] = useState({ email: "", password: "" })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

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

      if (data.user.user_type !== "associate") {
        throw new Error("This account does not have associate privileges")
      }

      // Hard navigation so the browser sends the new auth cookie on a fresh request,
      // bypassing any stale Next.js RSC cache that could resolve to the wrong dashboard.
      window.location.href = associateNextPath()
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {method === "phone" ? (
        <PhoneOtpLogin preferredRole="associate" preferredPath={associateNextPath()} registerHref="/associate/register" />
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="email" className="text-xs font-medium text-foreground">
              Email Address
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
              className="h-8 text-xs"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="password" className="text-xs font-medium text-foreground">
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
              className="h-8 text-xs"
            />
          </div>

          {error && <p role="alert" className="text-xs text-red-600 bg-red-50 p-2 rounded">{error}</p>}

          <Button type="submit" disabled={loading} className="w-full h-8 text-xs">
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
    </div>
  )
}
