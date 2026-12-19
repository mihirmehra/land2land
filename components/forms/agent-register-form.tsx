"use client"

import type React from "react"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { notify } from "@/lib/notify"
import type { UserType } from "@/lib/agreement-links"

export default function AssociateRegisterForm() {
  const router = useRouter()
  const [formData, setFormData] = useState({
    username: "",
    email: "",
    password: "",
    confirmPassword: "",
    phone_number: "",
    agency_name: "",
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [agreementAccepted, setAgreementAccepted] = useState<Record<string, boolean>>({})

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleAgreementChange = (agreementId: string, accepted: boolean) => {
    setAgreementAccepted((prev) => ({ ...prev, [agreementId]: accepted }))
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

    // Check if all required agreements are accepted
    const requiredAgreements = Object.values(agreementAccepted)
    if (requiredAgreements.length > 0 && !requiredAgreements.every((accepted) => accepted)) {
      setError("You must accept all agreements to continue")
      return
    }

    setLoading(true)

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: formData.username,
          email: formData.email,
          password: formData.password,
          phone_number: formData.phone_number,
          user_type: "associate",
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || "Registration failed")
      }

      notify.success("Welcome to Land2Land!", {
        description: "Your associate account has been created successfully. Check your email for a welcome message.",
      })
      router.push("/associate/login?success=registered")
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
        <label htmlFor="agency_name" className="text-xs font-medium text-foreground">
          Agency/Company Name
        </label>
        <Input
          id="agency_name"
          name="agency_name"
          type="text"
          placeholder="Your Agency Name"
          value={formData.agency_name}
          onChange={handleChange}
          required
          className="h-8 text-xs"
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="username" className="text-xs font-medium text-foreground">
          Associate Name
        </label>
        <Input
          id="username"
          name="username"
          type="text"
          placeholder="John Smith"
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
          placeholder="associate@agency.com"
          value={formData.email}
          onChange={handleChange}
          required
          className="h-8 text-xs"
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="phone" className="text-xs font-medium text-foreground">
          Phone Number
        </label>
        <Input
          id="phone"
          name="phone_number"
          type="tel" inputMode="tel" pattern="(\+?91[ -]?|0)?[6-9][0-9]{4}[ -]?[0-9]{5}" title="Enter a valid 10-digit Indian mobile number"
          placeholder="+91 98765 43210"
          value={formData.phone_number}
          onChange={handleChange}
          required
          className="h-8 text-xs"
        />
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

      {error && <p className="text-xs text-red-600 bg-red-50 p-2 rounded">{error}</p>}

      <Button type="submit" disabled={loading} className="w-full h-8 text-xs bg-blue-600 hover:bg-blue-700">
        {loading ? "Creating account..." : "Register as Associate"}
      </Button>

      <p className="text-xs text-muted-foreground text-center">
        By registering, you agree to our Terms of Service and Privacy Policy
      </p>
    </form>
  )
}
