"use client"

import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

const COUNTRIES = [
  { code: "91", label: "IN +91" },
  { code: "1", label: "US +1" },
  { code: "44", label: "UK +44" },
  { code: "971", label: "AE +971" },
  { code: "65", label: "SG +65" },
  { code: "61", label: "AU +61" },
]

interface PhoneNumberFieldProps {
  id: string
  phone: string
  countryCode: string
  onPhoneChange: (value: string) => void
  onCountryCodeChange: (value: string) => void
  disabled?: boolean
  size?: "sm" | "md"
  label?: string
}

export function PhoneNumberField({
  id,
  phone,
  countryCode,
  onPhoneChange,
  onCountryCodeChange,
  disabled,
  size = "md",
  label = "Mobile number",
}: PhoneNumberFieldProps) {
  const height = size === "sm" ? "h-8 text-xs" : "h-11 text-sm"
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className={cn("font-medium text-foreground", size === "sm" ? "text-xs" : "text-sm")}>
        {label}
      </label>
      <div className="flex gap-2">
        <label htmlFor={`${id}-country`} className="sr-only">
          Country code
        </label>
        <select
          id={`${id}-country`}
          value={countryCode}
          onChange={(event) => onCountryCodeChange(event.target.value)}
          disabled={disabled}
          className={cn(
            "shrink-0 rounded-md border border-input bg-background px-2 text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
            height,
          )}
        >
          {COUNTRIES.map((country) => (
            <option key={country.code} value={country.code}>
              {country.label}
            </option>
          ))}
        </select>
        <Input
          id={id}
          name="phone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          placeholder={countryCode === "91" ? "98765 43210" : "Mobile number"}
          value={phone}
          onChange={(event) => onPhoneChange(event.target.value.replace(/[^\d\s-]/g, "").slice(0, 16))}
          disabled={disabled}
          required
          className={height}
        />
      </div>
    </div>
  )
}
