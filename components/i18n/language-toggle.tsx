"use client"

import { Languages } from "lucide-react"
import { cn } from "@/lib/utils"
import { useLanguage } from "./language-provider"

const OPTIONS = [
  { value: "en", label: "EN", name: "English" },
  { value: "hi", label: "हिं", name: "हिन्दी" },
] as const

export function LanguageToggle({ className }: { className?: string }) {
  const { lang, setLang, isTranslating } = useLanguage()

  return (
    <div
      translate="no"
      role="group"
      aria-label="Language"
      aria-busy={isTranslating}
      className={cn(
        "notranslate inline-flex h-10 shrink-0 items-center rounded-full border border-line bg-white p-0.5",
        className,
      )}
    >
      {OPTIONS.map((option) => {
        const active = lang === option.value
        return (
          <button
            key={option.value}
            type="button"
            lang={option.value}
            aria-pressed={active}
            aria-label={option.name}
            onClick={() => setLang(option.value)}
            className={cn(
              "inline-flex h-9 min-w-9 items-center justify-center rounded-full px-2.5 text-[13px] font-semibold leading-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
              active ? "bg-forest text-white" : "text-forest hover:bg-mint",
              active && isTranslating && "animate-pulse",
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

export function LanguageIconButton({ className }: { className?: string }) {
  const { lang, toggleLang, isTranslating } = useLanguage()
  const nextName = lang === "hi" ? "English" : "हिन्दी"

  return (
    <button
      type="button"
      translate="no"
      onClick={toggleLang}
      aria-label={`Switch language to ${nextName}`}
      aria-busy={isTranslating}
      className={cn(
        "notranslate inline-flex h-10 min-w-10 shrink-0 items-center justify-center gap-1 rounded-full border border-line bg-white px-2.5 text-[13px] font-semibold leading-none text-forest transition-colors hover:bg-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand",
        isTranslating && "animate-pulse",
        className,
      )}
    >
      <Languages className="size-4" aria-hidden="true" />
      <span>{lang === "hi" ? "EN" : "हिं"}</span>
    </button>
  )
}

export function LanguageFloatingButton({ className }: { className?: string }) {
  const { lang, toggleLang, isTranslating } = useLanguage()
  const nextName = lang === "hi" ? "English" : "हिन्दी"

  return (
    <button
      type="button"
      translate="no"
      onClick={toggleLang}
      aria-label={`Switch language to ${nextName}`}
      aria-busy={isTranslating}
      className={cn(
        "notranslate fixed left-[max(12px,env(safe-area-inset-left,0px))] z-40 inline-flex size-11 items-center justify-center rounded-full border border-white/80 bg-forest text-[13px] font-bold leading-none text-white shadow-[0_6px_18px_rgba(10,50,25,0.3)] transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2",
        isTranslating && "animate-pulse",
        className,
      )}
    >
      {lang === "hi" ? "EN" : "हिं"}
    </button>
  )
}
