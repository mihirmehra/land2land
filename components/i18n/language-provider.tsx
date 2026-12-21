"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"
import { clearGoogleTranslation, hasGoogleTranslation, translatePageTo } from "@/lib/i18n/google-translate"
import { startHindiTyping } from "@/lib/i18n/hindi-typing"
import { startPageTranslation } from "@/lib/i18n/page-translator"
import { LANGUAGE_COOKIE, type Language } from "@/lib/i18n/shared"

type LanguageContextValue = {
  lang: Language
  isTranslating: boolean
  setLang: (lang: Language) => void
  toggleLang: () => void
}

const LanguageContext = createContext<LanguageContextValue | null>(null)

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365

function storeLanguage(lang: Language) {
  document.cookie = `${LANGUAGE_COOKIE}=${lang}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax`
}

export function LanguageProvider({ initialLang, children }: { initialLang: Language; children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>(initialLang)
  const [isTranslating, setIsTranslating] = useState(false)

  const setLang = useCallback(
    (next: Language) => {
      if (next === lang) return
      storeLanguage(next)

      if (next === "en") {
        // Google's translation can only be fully undone by reloading the original page.
        clearGoogleTranslation()
        setIsTranslating(true)
        window.location.reload()
        return
      }

      setLangState(next)
    },
    [lang],
  )

  const toggleLang = useCallback(() => setLang(lang === "hi" ? "en" : "hi"), [lang, setLang])

  useEffect(() => {
    document.documentElement.lang = lang

    if (lang === "en") {
      if (hasGoogleTranslation()) clearGoogleTranslation()
      return startPageTranslation("en", { textNodes: true })
    }

    let cancelled = false
    const stopTyping = startHindiTyping()
    const stopAttributes = startPageTranslation(lang, { textNodes: false })
    setIsTranslating(true)
    translatePageTo(lang)
      .catch((error) => console.error("Hindi translation failed:", error))
      .finally(() => {
        if (!cancelled) setIsTranslating(false)
      })

    return () => {
      cancelled = true
      stopTyping()
      stopAttributes()
    }
  }, [lang])

  const value = useMemo(() => ({ lang, isTranslating, setLang, toggleLang }), [lang, isTranslating, setLang, toggleLang])

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useLanguage() {
  const context = useContext(LanguageContext)
  if (!context) throw new Error("useLanguage must be used within a LanguageProvider")
  return context
}
