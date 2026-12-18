"use client"

import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { sanitizeIndianMobileInput } from "@/lib/phone"

interface PhoneNumberFieldProps {
  id: string
  phone: string
  onPhoneChange: (value: string) => void
  disabled?: boolean
  size?: "sm" | "md"
  label?: string
}

export function PhoneNumberField({
  id,
  phone,
  onPhoneChange,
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
        <span
          aria-hidden="true"
          className={cn(
            "flex shrink-0 items-center rounded-md border border-input bg-muted px-3 font-medium text-foreground",
            height,
          )}
        >
          +91
        </span>
        <Input
          id={id}
          name="phone"
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          placeholder="98765 43210"
          maxLength={14}
          pattern="[6-9][0-9]{9}"
          aria-describedby={`${id}-hint`}
          value={phone}
          onChange={(event) => onPhoneChange(sanitizeIndianMobileInput(event.target.value))}
          disabled={disabled}
          required
          className={height}
        />
      </div>
      <p id={`${id}-hint`} className="text-xs text-muted-foreground">
        Indian mobile numbers only (10 digits).
      </p>
    </div>
  )
}
