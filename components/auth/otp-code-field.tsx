"use client"

import { REGEXP_ONLY_DIGITS } from "input-otp"
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp"

interface OtpCodeFieldProps {
  value: string
  onChange: (value: string) => void
  onComplete?: (value: string) => void
  disabled?: boolean
  maskedPhone: string
  /** Status line shown after a send, e.g. "OTP request submitted successfully." */
  notice?: string
  resendInSeconds: number
  sending: boolean
  onResend: () => void
  onChangeNumber: () => void
}

export function OtpCodeField({
  value,
  onChange,
  onComplete,
  disabled,
  maskedPhone,
  notice,
  resendInSeconds,
  sending,
  onResend,
  onChangeNumber,
}: OtpCodeFieldProps) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <label htmlFor="otp-code" className="text-sm font-medium text-foreground">
          Enter the 6-digit code
        </label>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {"Sent to "}
          <span className="font-medium text-foreground">{maskedPhone}</span>
          {". The code expires in 5 minutes."}
        </p>
        {notice && (
          <p role="status" className="text-xs font-medium leading-relaxed text-primary">
            {notice}
          </p>
        )}
      </div>

      <InputOTP
        id="otp-code"
        maxLength={6}
        pattern={REGEXP_ONLY_DIGITS}
        inputMode="numeric"
        autoComplete="one-time-code"
        value={value}
        onChange={onChange}
        onComplete={onComplete}
        disabled={disabled}
        containerClassName="justify-center"
        aria-label="One-time code"
      >
        <InputOTPGroup>
          {Array.from({ length: 6 }, (_, index) => (
            <InputOTPSlot key={index} index={index} className="size-11 text-base" />
          ))}
        </InputOTPGroup>
      </InputOTP>

      <div className="flex items-center justify-between text-xs">
        <button
          type="button"
          onClick={onChangeNumber}
          disabled={disabled}
          className="font-medium text-primary underline-offset-2 hover:underline disabled:opacity-50"
        >
          Change number
        </button>
        {resendInSeconds > 0 ? (
          <span className="text-muted-foreground" aria-live="polite">
            {`Resend in ${resendInSeconds}s`}
          </span>
        ) : (
          <button
            type="button"
            onClick={onResend}
            disabled={disabled || sending}
            className="font-medium text-primary underline-offset-2 hover:underline disabled:opacity-50"
          >
            {sending ? "Sending..." : "Resend code"}
          </button>
        )}
      </div>
    </div>
  )
}

export function maskPhoneForDisplay(countryCode: string, phone: string): string {
  const digits = phone.replace(/\D/g, "")
  return `+${countryCode} ${"*".repeat(Math.max(0, digits.length - 4))}${digits.slice(-4)}`
}
