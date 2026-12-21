import { DEVANAGARI, LATIN_LETTERS, translateTexts } from "@/lib/i18n/google-api"
import type { Language } from "@/lib/i18n/shared"

const TRANSLATED_ATTRIBUTES = ["placeholder", "title", "aria-label"] as const
const SKIPPED_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "INPUT", "SELECT", "CODE", "PRE", "SVG"])
const SKIP_SELECTOR = ".notranslate, [translate='no'], [contenteditable=''], [contenteditable='true'], #google_translate_element"
const FLUSH_DELAY_MS = 120

type Direction = { from: Language; to: Language; needsTranslation: (text: string) => boolean }

const DIRECTIONS: Record<Language, Direction> = {
  // English mode: stored Hindi content is shown in English.
  en: { from: "hi", to: "en", needsTranslation: (text) => DEVANAGARI.test(text) },
  // Hindi mode: Google's page widget handles text, but not form placeholders or labels.
  hi: { from: "en", to: "hi", needsTranslation: (text) => LATIN_LETTERS.test(text) && !DEVANAGARI.test(text) },
}

function isSkipped(element: Element | null): boolean {
  if (!element) return true
  if (SKIPPED_TAGS.has(element.tagName.toUpperCase())) return true
  return element.closest(SKIP_SELECTOR) !== null
}

export function startPageTranslation(lang: Language, { textNodes }: { textNodes: boolean }): () => void {
  const direction = DIRECTIONS[lang]
  const written = new WeakMap<Node, string>()
  const pendingTexts = new Set<Text>()
  const pendingAttributes = new Map<Element, Set<string>>()
  let timer: number | null = null
  let stopped = false

  const schedule = () => {
    if (timer === null) timer = window.setTimeout(flush, FLUSH_DELAY_MS)
  }

  const queueText = (node: Text) => {
    const value = node.nodeValue ?? ""
    if (written.get(node) === value || !direction.needsTranslation(value)) return
    if (isSkipped(node.parentElement)) return
    pendingTexts.add(node)
    schedule()
  }

  const queueAttribute = (element: Element, name: string) => {
    const value = element.getAttribute(name)
    if (!value || written.get(element) === `${name}:${value}` || !direction.needsTranslation(value)) return
    if (element.closest(SKIP_SELECTOR)) return
    // Rapidly changing placeholders (typing animations) are localised by their own component.
    if (element.hasAttribute("data-i18n-skip-attributes")) return
    const names = pendingAttributes.get(element) ?? new Set<string>()
    names.add(name)
    pendingAttributes.set(element, names)
    schedule()
  }

  const scan = (root: Node) => {
    if (root.nodeType === Node.TEXT_NODE) {
      if (textNodes) queueText(root as Text)
      return
    }
    if (!(root instanceof Element) || isSkipped(root)) {
      if (root instanceof Element && (root.tagName === "INPUT" || root.tagName === "TEXTAREA")) {
        TRANSLATED_ATTRIBUTES.forEach((name) => queueAttribute(root, name))
      }
      return
    }

    TRANSLATED_ATTRIBUTES.forEach((name) => queueAttribute(root, name))
    root.querySelectorAll("[placeholder], [title], [aria-label]").forEach((element) => {
      TRANSLATED_ATTRIBUTES.forEach((name) => queueAttribute(element, name))
    })

    if (!textNodes) return
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let node = walker.nextNode(); node; node = walker.nextNode()) queueText(node as Text)
  }

  async function flush() {
    timer = null
    const texts = [...pendingTexts]
    const attributes = [...pendingAttributes]
    pendingTexts.clear()
    pendingAttributes.clear()

    const sources = new Set<string>()
    texts.forEach((node) => sources.add((node.nodeValue ?? "").trim()))
    attributes.forEach(([element, names]) => names.forEach((name) => sources.add(element.getAttribute(name)?.trim() ?? "")))
    sources.delete("")
    if (!sources.size) return

    const list = [...sources]
    const translated = await translateTexts(list, direction.from, direction.to)
    if (stopped) return
    const lookup = new Map(list.map((source, index) => [source, translated[index]]))

    for (const node of texts) {
      const value = node.nodeValue ?? ""
      const result = lookup.get(value.trim())
      if (!result || !node.isConnected) continue
      const leading = value.match(/^\s*/)?.[0] ?? ""
      const trailing = value.match(/\s*$/)?.[0] ?? ""
      const next = `${leading}${result}${trailing}`
      written.set(node, next)
      node.nodeValue = next
    }

    for (const [element, names] of attributes) {
      for (const name of names) {
        const value = element.getAttribute(name)?.trim() ?? ""
        const result = lookup.get(value)
        if (!result || !element.isConnected) continue
        written.set(element, `${name}:${result}`)
        element.setAttribute(name, result)
      }
    }
  }

  const observer = new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type === "characterData") {
        if (textNodes) queueText(mutation.target as Text)
      } else if (mutation.type === "attributes" && mutation.attributeName) {
        queueAttribute(mutation.target as Element, mutation.attributeName)
      } else {
        mutation.addedNodes.forEach(scan)
      }
    }
  })

  observer.observe(document.body, {
    subtree: true,
    childList: true,
    characterData: textNodes,
    attributes: true,
    attributeFilter: [...TRANSLATED_ATTRIBUTES],
  })
  scan(document.body)

  return () => {
    stopped = true
    observer.disconnect()
    if (timer !== null) window.clearTimeout(timer)
  }
}
