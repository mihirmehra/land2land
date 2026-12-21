export const DEVANAGARI = /[\u0900-\u097F]/
export const LATIN_LETTERS = /[A-Za-z]/

const TRANSLITERATE_URL = "https://inputtools.google.com/request"
const TRANSLATE_URL = "https://translate.googleapis.com/translate_a/single"
const MAX_CHUNK_CHARS = 1500

const transliterations = new Map<string, Promise<string | null>>()
const translations = new Map<string, Promise<string | null>>()

export function transliterateToHindi(word: string): Promise<string | null> {
  const key = word.toLowerCase()
  const cached = transliterations.get(key)
  if (cached) return cached

  const request = fetch(`${TRANSLITERATE_URL}?text=${encodeURIComponent(key)}&itc=hi-t-i0-und&num=1`)
    .then((response) => (response.ok ? response.json() : null))
    .then((data) => {
      if (!Array.isArray(data) || data[0] !== "SUCCESS") return null
      const suggestion = data[1]?.[0]?.[1]?.[0]
      return typeof suggestion === "string" && DEVANAGARI.test(suggestion) ? suggestion : null
    })
    .catch(() => null)
    .then((result) => {
      if (result === null) transliterations.delete(key)
      return result
    })

  transliterations.set(key, request)
  return request
}

async function requestTranslation(text: string, from: string, to: string): Promise<string | null> {
  const url = `${TRANSLATE_URL}?client=gtx&sl=${from}&tl=${to}&dt=t&q=${encodeURIComponent(text)}`
  const response = await fetch(url)
  if (!response.ok) return null
  const data = await response.json()
  if (!Array.isArray(data?.[0])) return null
  return data[0].map((segment: unknown[]) => (typeof segment?.[0] === "string" ? segment[0] : "")).join("")
}

async function translateChunk(texts: string[], from: string, to: string): Promise<(string | null)[]> {
  try {
    const joined = await requestTranslation(texts.join("\n"), from, to)
    const parts = joined?.split("\n")
    if (parts && parts.length === texts.length) return parts.map((part) => part.trim() || null)
  } catch {
    // Fall through to one request per text so a single bad string doesn't fail the batch.
  }
  return Promise.all(texts.map((text) => requestTranslation(text, from, to).catch(() => null)))
}

export function translateTexts(texts: string[], from: string, to: string): Promise<(string | null)[]> {
  const pending: string[] = []
  const resolvers = new Map<string, (value: string | null) => void>()

  const results = texts.map((text) => {
    const key = `${from}:${to}:${text}`
    let cached = translations.get(key)
    if (!cached) {
      cached = new Promise<string | null>((resolve) => resolvers.set(text, resolve))
      translations.set(key, cached)
      pending.push(text)
    }
    return cached
  })

  const chunks: string[][] = []
  let current: string[] = []
  let size = 0
  for (const text of pending) {
    if (current.length && size + text.length > MAX_CHUNK_CHARS) {
      chunks.push(current)
      current = []
      size = 0
    }
    current.push(text)
    size += text.length + 1
  }
  if (current.length) chunks.push(current)

  for (const chunk of chunks) {
    translateChunk(chunk, from, to).then((translated) => {
      chunk.forEach((text, index) => {
        const value = translated[index] ?? null
        if (value === null) translations.delete(`${from}:${to}:${text}`)
        resolvers.get(text)?.(value)
      })
    })
  }

  return Promise.all(results)
}
