import type { Language } from "@/lib/i18n/shared"

type TranslateElementOptions = { pageLanguage: string; includedLanguages: string; autoDisplay: boolean }

declare global {
  interface Window {
    google?: { translate?: { TranslateElement: new (options: TranslateElementOptions, containerId: string) => unknown } }
    googleTranslateElementInit?: () => void
  }
}

const SCRIPT_SRC = "https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit"
const CONTAINER_ID = "google_translate_element"
const GOOGLE_COOKIE = "googtrans"
const COMBO_TIMEOUT_MS = 10000

let widgetPromise: Promise<void> | null = null
let domPatched = false

function cookieDomains(): (string | null)[] {
  const host = window.location.hostname
  const parts = host.split(".")
  const domains: (string | null)[] = [null, host]
  if (parts.length > 2) domains.push(`.${parts.slice(-2).join(".")}`)
  return domains
}

function writeGoogleCookie(value: string | null) {
  for (const domain of cookieDomains()) {
    const scope = `path=/${domain ? `; domain=${domain}` : ""}`
    document.cookie = value
      ? `${GOOGLE_COOKIE}=${value}; ${scope}`
      : `${GOOGLE_COOKIE}=; ${scope}; expires=Thu, 01 Jan 1970 00:00:00 GMT`
  }
}

export function hasGoogleTranslation(): boolean {
  return document.cookie.split("; ").some((entry) => entry.startsWith(`${GOOGLE_COOKIE}=/en/hi`))
}

export function clearGoogleTranslation() {
  writeGoogleCookie(null)
}

// Google Translate wraps text nodes in <font> elements, so React can try to remove or
// insert relative to a node that is no longer its child. Tolerate that instead of crashing.
function patchDomForTranslation() {
  if (domPatched) return
  domPatched = true

  const originalRemoveChild = Node.prototype.removeChild
  Node.prototype.removeChild = function <T extends Node>(this: Node, child: T): T {
    if (child.parentNode !== this) return child
    return originalRemoveChild.call(this, child) as T
  }

  const originalInsertBefore = Node.prototype.insertBefore
  Node.prototype.insertBefore = function <T extends Node>(this: Node, node: T, reference: Node | null): T {
    if (reference && reference.parentNode !== this) return originalInsertBefore.call(this, node, null) as T
    return originalInsertBefore.call(this, node, reference) as T
  }
}

function loadWidget(): Promise<void> {
  if (widgetPromise) return widgetPromise

  widgetPromise = new Promise<void>((resolve, reject) => {
    if (!document.getElementById(CONTAINER_ID)) {
      const container = document.createElement("div")
      container.id = CONTAINER_ID
      container.setAttribute("aria-hidden", "true")
      document.body.appendChild(container)
    }

    window.googleTranslateElementInit = () => {
      const TranslateElement = window.google?.translate?.TranslateElement
      if (!TranslateElement) {
        reject(new Error("Google Translate did not initialise"))
        return
      }
      new TranslateElement({ pageLanguage: "en", includedLanguages: "hi", autoDisplay: false }, CONTAINER_ID)
      resolve()
    }

    const script = document.createElement("script")
    script.src = SCRIPT_SRC
    script.async = true
    script.onerror = () => {
      widgetPromise = null
      script.remove()
      reject(new Error("Google Translate failed to load"))
    }
    document.head.appendChild(script)
  })

  return widgetPromise
}

function waitForHindiOption(): Promise<HTMLSelectElement> {
  return new Promise((resolve, reject) => {
    const startedAt = Date.now()
    const check = () => {
      const combo = document.querySelector<HTMLSelectElement>("select.goog-te-combo")
      if (combo?.querySelector('option[value="hi"]')) {
        resolve(combo)
        return
      }
      if (Date.now() - startedAt > COMBO_TIMEOUT_MS) {
        reject(new Error("Google Translate language list did not load"))
        return
      }
      window.setTimeout(check, 100)
    }
    check()
  })
}

export async function translatePageTo(lang: Exclude<Language, "en">) {
  patchDomForTranslation()
  writeGoogleCookie(`/en/${lang}`)
  await loadWidget()
  const combo = await waitForHindiOption()
  if (combo.value !== lang) {
    combo.value = lang
    combo.dispatchEvent(new Event("change"))
  }
}
