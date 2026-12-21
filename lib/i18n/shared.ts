export type Language = "en" | "hi"

// Versioned so visitors who tried the earlier Hindi engine start again on English.
export const LANGUAGE_COOKIE = "l2l_lang_v2"
export const SUPPORTED_LANGUAGES: Language[] = ["en", "hi"]

export function isLanguage(value: unknown): value is Language {
  return value === "en" || value === "hi"
}
