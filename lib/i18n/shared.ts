export type Language = "en" | "hi"

export const LANGUAGE_COOKIE = "l2l_lang"
export const SUPPORTED_LANGUAGES: Language[] = ["en", "hi"]

export const MAX_TEXT_LENGTH = 4000
export const MAX_BATCH_TEXTS = 40
export const MAX_BATCH_CHARS = 8000

const DEVANAGARI = /[\u0900-\u097F]/
const HAS_LATIN_LETTER = /[A-Za-z]/
const URL_ONLY = /^(https?:\/\/|www\.)\S+$/i
const EMAIL_ONLY = /^\S+@\S+\.\S+$/

export function isLanguage(value: unknown): value is Language {
  return value === "en" || value === "hi"
}

export function normalizeText(value: string): string {
  return value.replace(/\s+/g, " ").trim()
}

export function isTranslatable(normalized: string): boolean {
  if (normalized.length < 2 || normalized.length > MAX_TEXT_LENGTH) return false
  if (!HAS_LATIN_LETTER.test(normalized)) return false
  if (DEVANAGARI.test(normalized)) return false
  if (URL_ONLY.test(normalized) || EMAIL_ONLY.test(normalized)) return false
  return true
}
