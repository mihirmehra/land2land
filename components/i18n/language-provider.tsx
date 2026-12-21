"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"
import { createDomTranslator } from "@/lib/i18n/dom-translator"
import { LANGUAGE_COOKIE, type Language } from "@/lib/i18n/shared"

type LanguageContextValue = {
  lang: Language
  isTranslating: boolean
  setLang: (lang: Language) => void
  toggleLang: () => void
}

const LanguageContext = createContext<LanguageContextValue | null>(null)

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365

export function LanguageProvider({ initialLang, children }: { initialLang: Language; children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>(initialLang)
  const [isTranslating, setIsTranslating] = useState(false)

  const setLang = useCallback((next: Language) => {
    document.cookie = `${LANGUAGE_COOKIE}=${next}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax`
    setLangState(next)
  }, [])

  const toggleLang = useCallback(() => setLang(lang === "hi" ? "en" : "hi"), [lang, setLang])

  useEffect(() => {
    document.documentElement.lang = lang
    if (lang === "en") return

    const translator = createDomTranslator(lang, setIsTranslating)
    // Wait for hydration to settle so text edits never race React's first render.
    const delay = document.readyState === "complete" ? 0 : 400
    const timer = window.setTimeout(() => translator.start(), delay)

    return () => {
      window.clearTimeout(timer)
      translator.stop()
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
