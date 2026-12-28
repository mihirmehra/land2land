"use client"

import { useCallback, useEffect, useRef } from "react"
import { Mic, MicOff } from "lucide-react"
import { useLanguage } from "@/components/i18n/language-provider"
import { useVoiceSearch } from "@/hooks/use-voice-search"

interface VoiceInputButtonProps {
  /** Current field value, used to append the dictated text. */
  value: string
  onChange: (next: string) => void
  /** Text placed between existing content and the dictated text. */
  separator?: string
  /** Accessible name of the field, e.g. "Listing Title". */
  fieldLabel: string
  /** Pin the button to the top of the field (for textareas) instead of centering it. */
  alignTop?: boolean
}

export default function VoiceInputButton({
  value,
  onChange,
  separator = " ",
  fieldLabel,
  alignTop = false,
}: VoiceInputButtonProps) {
  const { lang } = useLanguage()
  const latest = useRef({ value, onChange, separator })

  useEffect(() => {
    latest.current = { value, onChange, separator }
  }, [value, onChange, separator])

  const handleResult = useCallback((text: string) => {
    const spoken = text.trim()
    if (!spoken) return
    const { value: current, onChange: update, separator: sep } = latest.current
    update(current.trim() ? `${current.replace(/\s+$/, "")}${sep}${spoken}` : spoken)
  }, [])

  const { isListening, isSupported, startListening, stopListening, error } = useVoiceSearch({
    lang: lang === "hi" ? "hi-IN" : "en-IN",
    onResult: handleResult,
  })

  const label = isListening ? `Stop voice input for ${fieldLabel}` : `Speak to fill ${fieldLabel}`
  const Icon = isSupported ? Mic : MicOff

  return (
    <button
      type="button"
      onClick={isListening ? stopListening : startListening}
      disabled={!isSupported}
      aria-pressed={isListening}
      aria-label={label}
      title={error || (isSupported ? label : "Voice input is not supported in this browser")}
      className={`notranslate absolute right-2 flex h-7 w-7 items-center justify-center rounded-full border transition-colors focus:outline-none focus:ring-1 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-40 ${
        alignTop ? "top-2" : "top-1/2 -translate-y-1/2"
      } ${
        isListening
          ? "animate-pulse border-destructive bg-destructive text-destructive-foreground"
          : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground"
      }`}
    >
      <Icon size={14} aria-hidden="true" />
    </button>
  )
}
