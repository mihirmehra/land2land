import { DEVANAGARI, translateTexts } from "@/lib/i18n/google-api"

const TRANSLATE_TIMEOUT_MS = 4000

const VOWELS: Record<string, string> = {
  "अ": "a", "आ": "aa", "इ": "i", "ई": "ee", "उ": "u", "ऊ": "oo", "ऋ": "ri",
  "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au", "ऑ": "o", "ॲ": "e",
}

const MATRAS: Record<string, string> = {
  "ा": "aa", "ि": "i", "ी": "ee", "ु": "u", "ू": "oo", "ृ": "ri",
  "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ॉ": "o", "ॅ": "e",
}

const CONSONANTS: Record<string, string> = {
  "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "n",
  "च": "ch", "छ": "chh", "ज": "j", "झ": "jh", "ञ": "n",
  "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh", "ण": "n",
  "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n",
  "प": "p", "फ": "ph", "ब": "b", "भ": "bh", "म": "m",
  "य": "y", "र": "r", "ल": "l", "व": "v", "ळ": "l",
  "श": "sh", "ष": "sh", "स": "s", "ह": "h",
  "क़": "q", "ख़": "kh", "ग़": "g", "ज़": "z", "ड़": "r", "ढ़": "rh", "फ़": "f", "य़": "y",
}

const NUKTA_BASE: Record<string, string> = {
  "क": "क़", "ख": "ख़", "ग": "ग़", "ज": "ज़", "ड": "ड़", "ढ": "ढ़", "फ": "फ़", "य": "य़",
}

const SIGNS: Record<string, string> = { "ं": "n", "ँ": "n", "ः": "h", "ॐ": "om" }
const VIRAMA = "्"
const NUKTA = "़"
const DIGITS = "०१२३४५६७८९"

function romanizeWord(word: string): string {
  const chars = Array.from(word.normalize("NFC"))
  let out = ""
  for (let i = 0; i < chars.length; i++) {
    let char = chars[i]
    if (chars[i + 1] === NUKTA && NUKTA_BASE[char]) {
      char = NUKTA_BASE[char]
      i++
    }
    const consonant = CONSONANTS[char]
    if (consonant) {
      out += consonant
      const next = chars[i + 1]
      if (next === VIRAMA) {
        i++
      } else if (next && MATRAS[next]) {
        out += MATRAS[next]
        i++
      } else if (i + 1 < chars.length) {
        out += "a"
      }
      continue
    }
    const digit = DIGITS.indexOf(char)
    if (digit >= 0) out += String(digit)
    else out += VOWELS[char] ?? MATRAS[char] ?? SIGNS[char] ?? char
  }
  return out
}

export function romanizeDevanagari(text: string): string {
  return text.replace(/[\u0900-\u097F]+/g, romanizeWord)
}

export function slugifyLatin(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120)
    .replace(/-+$/g, "")
}

function fallbackSlug(): string {
  return `post-${Date.now().toString(36)}`
}

/** Instant English slug: Latin text is slugified, Devanagari is romanized. */
export function slugFromTextSync(text: string): string {
  return slugifyLatin(romanizeDevanagari(text))
}

function withTimeout<T>(promise: Promise<T>, fallback: T): Promise<T> {
  return Promise.race([promise, new Promise<T>((resolve) => setTimeout(() => resolve(fallback), TRANSLATE_TIMEOUT_MS))])
}

/** English slug for any title. Hindi is translated to English, falling back to romanization; never empty. */
export async function toEnglishSlug(text: string): Promise<string> {
  const value = (text || "").trim()
  if (!value) return fallbackSlug()
  if (!DEVANAGARI.test(value)) return slugifyLatin(value) || fallbackSlug()

  try {
    const [translated] = await withTimeout(translateTexts([value], "hi", "en"), [null])
    const slug = translated ? slugFromTextSync(translated) : ""
    if (slug) return slug
  } catch {
    // Fall back to romanization below.
  }
  return slugFromTextSync(value) || fallbackSlug()
}
