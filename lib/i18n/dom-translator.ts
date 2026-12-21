import {
  MAX_BATCH_CHARS,
  MAX_BATCH_TEXTS,
  isTranslatable,
  normalizeText,
  type Language,
} from "./shared"

const STORAGE_KEY = "l2l_i18n_cache_v1"
const STORAGE_LIMIT = 4000
const ATTRIBUTES = ["placeholder", "title", "aria-label", "alt"] as const
const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "CODE", "PRE", "CANVAS", "IFRAME"])
const SKIP_SELECTOR = '[translate="no"], .notranslate, [contenteditable=""], [contenteditable="true"]'
const RETRY_AFTER_MS = 20_000
const MAX_PARALLEL_REQUESTS = 3

type TextRecord = { src: string; out: string }
type AttrTarget = { el: Element; attr: string }
type Target = Text | AttrTarget

function isAttrTarget(target: Target): target is AttrTarget {
  return !(target instanceof Text)
}

export type DomTranslator = {
  start: () => void
  stop: () => void
}

export function createDomTranslator(lang: Exclude<Language, "en">, onBusyChange: (busy: boolean) => void): DomTranslator {
  const cache = new Map<string, string>()
  const textRecords = new WeakMap<Text, TextRecord>()
  const attrRecords = new WeakMap<Element, Map<string, TextRecord>>()
  const pending = new Map<string, Set<Target>>()
  const inFlight = new Set<string>()
  const failedAt = new Map<string, number>()

  let observer: MutationObserver | null = null
  let flushTimer: ReturnType<typeof setTimeout> | null = null
  let persistTimer: ReturnType<typeof setTimeout> | null = null
  let running = false
  let activeRequests = 0
  let busy = false

  function setBusy(next: boolean) {
    if (busy === next) return
    busy = next
    onBusyChange(next)
  }

  function loadCache() {
    try {
      const raw = window.localStorage.getItem(`${STORAGE_KEY}:${lang}`)
      if (!raw) return
      const entries = JSON.parse(raw) as [string, string][]
      for (const [key, value] of entries) cache.set(key, value)
    } catch {
      // A corrupt or unavailable cache only means strings are fetched again.
    }
  }

  function schedulePersist() {
    if (persistTimer) return
    persistTimer = setTimeout(() => {
      persistTimer = null
      try {
        const entries = Array.from(cache.entries()).slice(-STORAGE_LIMIT)
        window.localStorage.setItem(`${STORAGE_KEY}:${lang}`, JSON.stringify(entries))
      } catch {
        // Storage can be full or blocked; translations still work from memory.
      }
    }, 1500)
  }

  function isSkipped(node: Node): boolean {
    const element = node instanceof Element ? node : node.parentElement
    if (!element) return true
    if (SKIP_TAGS.has(element.tagName)) return true
    if (element.closest("svg")) return true
    return element.closest(SKIP_SELECTOR) !== null
  }

  function applyToText(node: Text, source: string, translated: string) {
    const leading = source.match(/^\s*/)?.[0] ?? ""
    const trailing = source.match(/\s*$/)?.[0] ?? ""
    const out = `${leading}${translated}${trailing}`
    textRecords.set(node, { src: source, out })
    node.nodeValue = out
  }

  function applyToAttr(el: Element, attr: string, source: string, translated: string) {
    const out = translated
    let records = attrRecords.get(el)
    if (!records) {
      records = new Map()
      attrRecords.set(el, records)
    }
    records.set(attr, { src: source, out })
    el.setAttribute(attr, out)
    el.setAttribute("data-l2l-i18n", "1")
  }

  function queue(key: string, target: Target) {
    const failed = failedAt.get(key)
    if (failed && Date.now() - failed < RETRY_AFTER_MS) return
    let targets = pending.get(key)
    if (!targets) {
      targets = new Set()
      pending.set(key, targets)
    }
    targets.add(target)
    scheduleFlush()
  }

  function handleText(node: Text) {
    const current = node.nodeValue ?? ""
    const record = textRecords.get(node)
    if (record && record.out === current) return
    if (isSkipped(node)) return
    const key = normalizeText(current)
    if (!isTranslatable(key)) return
    const cached = cache.get(key)
    if (cached) applyToText(node, current, cached)
    else queue(key, node)
  }

  function handleAttr(el: Element, attr: string) {
    const current = el.getAttribute(attr)
    if (!current) return
    const record = attrRecords.get(el)?.get(attr)
    if (record && record.out === current) return
    if (isSkipped(el)) return
    if (attr === "title" && el.tagName === "svg") return
    const key = normalizeText(current)
    if (!isTranslatable(key)) return
    const cached = cache.get(key)
    if (cached) applyToAttr(el, attr, current, cached)
    else queue(key, { el, attr })
  }

  function collect(root: Node) {
    if (root instanceof Text) {
      handleText(root)
      return
    }
    if (!(root instanceof Element || root instanceof Document || root instanceof DocumentFragment)) return
    if (root instanceof Element && isSkipped(root)) return

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    let node = walker.nextNode()
    while (node) {
      handleText(node as Text)
      node = walker.nextNode()
    }

    const selector = ATTRIBUTES.map((attr) => `[${attr}]`).join(",")
    if (root instanceof Element && root.matches(selector)) {
      for (const attr of ATTRIBUTES) handleAttr(root, attr)
    }
    root.querySelectorAll(selector).forEach((el) => {
      for (const attr of ATTRIBUTES) handleAttr(el, attr)
    })
  }

  function scheduleFlush() {
    if (flushTimer || !running) return
    flushTimer = setTimeout(() => {
      flushTimer = null
      void flush()
    }, 120)
  }

  function currentValue(target: Target): string | null {
    if (isAttrTarget(target)) return target.el.isConnected ? target.el.getAttribute(target.attr) : null
    return target.isConnected ? target.nodeValue : null
  }

  function applyResult(key: string, translated: string) {
    const targets = pending.get(key)
    pending.delete(key)
    if (!targets) return
    for (const target of targets) {
      const value = currentValue(target)
      if (value === null || normalizeText(value) !== key) continue
      if (isAttrTarget(target)) applyToAttr(target.el, target.attr, value, translated)
      else applyToText(target, value, translated)
    }
  }

  async function sendBatch(keys: string[]) {
    try {
      const response = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lang, texts: keys }),
      })
      if (!response.ok) throw new Error(`Translate failed with ${response.status}`)
      const data = (await response.json()) as { translations?: (string | null)[] }
      keys.forEach((key, index) => {
        const translated = data.translations?.[index]
        if (translated) {
          cache.set(key, translated)
          if (running) applyResult(key, translated)
        } else {
          failedAt.set(key, Date.now())
          pending.delete(key)
        }
      })
      schedulePersist()
    } catch {
      keys.forEach((key) => {
        failedAt.set(key, Date.now())
        pending.delete(key)
      })
    } finally {
      keys.forEach((key) => inFlight.delete(key))
    }
  }

  async function flush() {
    if (!running) return
    const keys = Array.from(pending.keys()).filter((key) => !inFlight.has(key))
    if (keys.length === 0) return

    const batches: string[][] = []
    let batch: string[] = []
    let chars = 0
    for (const key of keys) {
      if (batch.length >= MAX_BATCH_TEXTS || (batch.length > 0 && chars + key.length > MAX_BATCH_CHARS)) {
        batches.push(batch)
        batch = []
        chars = 0
      }
      batch.push(key)
      chars += key.length
      inFlight.add(key)
    }
    if (batch.length > 0) batches.push(batch)

    setBusy(true)
    const queueOfBatches = [...batches]
    const workers = Array.from({ length: Math.min(MAX_PARALLEL_REQUESTS, queueOfBatches.length) }, async () => {
      activeRequests += 1
      while (running) {
        const next = queueOfBatches.shift()
        if (!next) break
        await sendBatch(next)
      }
      activeRequests -= 1
    })
    await Promise.all(workers)
    if (activeRequests === 0 && pending.size === 0) setBusy(false)
    if (pending.size > 0 && Array.from(pending.keys()).some((key) => !inFlight.has(key) && !failedAt.has(key))) {
      scheduleFlush()
    } else if (activeRequests === 0) {
      setBusy(false)
    }
  }

  function onMutations(records: MutationRecord[]) {
    for (const record of records) {
      if (record.type === "childList") {
        record.addedNodes.forEach((node) => collect(node))
      } else if (record.type === "characterData") {
        if (record.target instanceof Text) handleText(record.target)
      } else if (record.type === "attributes" && record.attributeName) {
        handleAttr(record.target as Element, record.attributeName)
      }
    }
  }

  function restore() {
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
    let node = walker.nextNode()
    while (node) {
      const record = textRecords.get(node as Text)
      if (record && node.nodeValue === record.out) node.nodeValue = record.src
      node = walker.nextNode()
    }
    document.querySelectorAll("[data-l2l-i18n]").forEach((el) => {
      const records = attrRecords.get(el)
      records?.forEach((record, attr) => {
        if (el.getAttribute(attr) === record.out) el.setAttribute(attr, record.src)
      })
      el.removeAttribute("data-l2l-i18n")
    })
  }

  return {
    start() {
      if (running) return
      running = true
      loadCache()
      collect(document.body)
      observer = new MutationObserver(onMutations)
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: [...ATTRIBUTES],
      })
    },
    stop() {
      if (!running) return
      running = false
      observer?.disconnect()
      observer = null
      if (flushTimer) clearTimeout(flushTimer)
      flushTimer = null
      pending.clear()
      inFlight.clear()
      setBusy(false)
      restore()
    },
  }
}
