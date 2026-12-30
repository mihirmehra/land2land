/**
 * Allow-list validation for admin-managed <head> markup.
 *
 * strict  - used when an admin saves a tag. Unknown tags, unknown attributes,
 *           event handlers and non-http(s) URLs are rejected.
 * lenient - used when stored tags are rendered or served. It still blocks
 *           anything that can execute outside an admin-approved <script>
 *           (event handlers, javascript: URLs, disallowed elements) but does
 *           not reject unusual attributes, so existing legitimate tags keep
 *           working.
 *
 * Inline <script> bodies are allowed because analytics snippets need them.
 * That is only acceptable because writes are restricted to admins.
 */

export const HEAD_TAG_TYPES = ["meta", "link", "script", "style", "noscript", "other"] as const
export type HeadTagType = (typeof HEAD_TAG_TYPES)[number]

export const MAX_HEAD_TAG_LENGTH = 20_000
export const MAX_HEAD_TAG_DESCRIPTION_LENGTH = 300

export type HeadTagValidation = { ok: true; normalized: string; tagNames: string[] } | { ok: false; error: string }

type Mode = "strict" | "lenient"

const TOP_LEVEL_TAGS = new Set(["meta", "link", "script", "style", "noscript", "title"])
const NOSCRIPT_TAGS = new Set(["img", "iframe", "link", "style", "meta"])
const VOID_TAGS = new Set(["meta", "link", "img"])

const COMMON_ATTRS = ["id", "class", "nonce"]
const ATTRS_BY_TAG: Record<string, ReadonlySet<string>> = {
  meta: new Set([...COMMON_ATTRS, "name", "property", "content", "charset", "http-equiv", "itemprop", "media"]),
  link: new Set([
    ...COMMON_ATTRS, "rel", "href", "type", "sizes", "media", "as", "crossorigin", "hreflang", "integrity",
    "referrerpolicy", "title", "color", "imagesrcset", "imagesizes", "fetchpriority",
  ]),
  script: new Set([
    ...COMMON_ATTRS, "src", "type", "async", "defer", "crossorigin", "integrity", "referrerpolicy", "charset",
    "nomodule", "fetchpriority",
  ]),
  style: new Set([...COMMON_ATTRS, "media", "type"]),
  noscript: new Set(COMMON_ATTRS),
  title: new Set(COMMON_ATTRS),
  img: new Set([...COMMON_ATTRS, "src", "alt", "width", "height", "style", "loading", "referrerpolicy"]),
  iframe: new Set([...COMMON_ATTRS, "src", "width", "height", "style", "title", "loading", "referrerpolicy", "frameborder"]),
}

const URL_ATTRS = new Set(["src", "href", "imagesrcset"])
const SAFE_HTTP_EQUIV = new Set(["x-ua-compatible", "content-language", "content-type"])
const SAFE_SCRIPT_TYPES = new Set([
  "", "module", "text/javascript", "application/javascript", "application/ld+json", "application/json",
])

const OPEN_TAG =
  /^<([a-zA-Z][a-zA-Z0-9-]*)((?:\s+[^\s"'<>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*(\/?)>/
const ATTRIBUTE = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g

function fail(error: string): { ok: false; error: string } {
  return { ok: false, error }
}

function isSafeUrl(value: string): boolean {
  if (/&(#|colon|tab|newline)/i.test(value)) return false
  const compact = value.replace(/[\u0000-\u0020]/g, "").toLowerCase()
  if (compact === "") return true
  const scheme = /^([a-z][a-z0-9+.-]*):/.exec(compact)
  return !scheme || scheme[1] === "http" || scheme[1] === "https"
}

function isSafeCss(value: string): boolean {
  return !/javascript:|expression\s*\(|behavior\s*:|@import|<\/?script/i.test(value)
}

function validateAttributes(tag: string, raw: string, mode: Mode): string | null {
  const allowed = ATTRS_BY_TAG[tag]
  const attrs = new Map<string, string>()
  for (const match of raw.matchAll(ATTRIBUTE)) {
    const name = match[1].toLowerCase()
    const value = match[2] ?? match[3] ?? match[4] ?? ""
    if (name.startsWith("on")) return `Event handler attributes (${name}) are not allowed`
    if (name === "style" && !isSafeCss(value)) return "Unsafe CSS in style attribute"
    if (URL_ATTRS.has(name)) {
      const urls = name === "imagesrcset" ? value.split(",").map((part) => part.trim().split(/\s+/)[0] ?? "") : [value]
      if (!urls.every(isSafeUrl)) return `The ${name} attribute must be an http(s) or relative URL`
    }
    if (mode === "strict") {
      const known = allowed?.has(name) || name.startsWith("data-") || name.startsWith("aria-")
      if (!known) return `The ${name} attribute is not allowed on <${tag}>`
    }
    attrs.set(name, value)
  }

  if (mode === "strict") {
    if (tag === "meta") {
      const httpEquiv = attrs.get("http-equiv")?.toLowerCase()
      if (httpEquiv && !SAFE_HTTP_EQUIV.has(httpEquiv)) return `meta http-equiv="${httpEquiv}" is not allowed`
    }
    if (tag === "script") {
      const type = (attrs.get("type") ?? "").trim().toLowerCase()
      if (!SAFE_SCRIPT_TYPES.has(type)) return `script type "${type}" is not allowed`
    }
    if (tag === "iframe" && !attrs.get("src")) return "iframe requires an src"
  }
  return null
}

function scan(html: string, allowed: ReadonlySet<string>, mode: Mode, names: string[], depth: number): string | null {
  if (depth > 2) return "Tags are nested too deeply"
  let index = 0
  while (index < html.length) {
    const rest = html.slice(index)
    const whitespace = /^\s+/.exec(rest)
    if (whitespace) {
      index += whitespace[0].length
      continue
    }
    if (rest.startsWith("<!--")) {
      const end = rest.indexOf("-->")
      if (end === -1) return "Unclosed HTML comment"
      index += end + 3
      continue
    }
    const open = OPEN_TAG.exec(rest)
    if (!open) return "Only complete, well-formed HTML tags are allowed"
    const tag = open[1].toLowerCase()
    if (!allowed.has(tag)) return `<${tag}> tags are not allowed here`
    const attributeError = validateAttributes(tag, open[2], mode)
    if (attributeError) return attributeError
    names.push(tag)
    index += open[0].length
    if (VOID_TAGS.has(tag)) continue
    if (open[3] === "/") return `<${tag}> must have a closing tag`

    const after = html.slice(index)
    const close = new RegExp(`</${tag}\\s*>`, "i").exec(after)
    if (!close) return `Missing closing </${tag}> tag`
    const inner = after.slice(0, close.index)

    if (tag === "noscript") {
      const innerError = scan(inner, NOSCRIPT_TAGS, mode, names, depth + 1)
      if (innerError) return innerError
    } else if (tag === "iframe" || tag === "title") {
      if (/[<>]/.test(inner)) return `<${tag}> cannot contain markup`
    } else if (tag === "style") {
      if (!isSafeCss(inner)) return "Unsafe CSS in <style>"
    } else if (tag === "script") {
      const hasSrc = /\ssrc\s*=/i.test(open[2])
      if (hasSrc && inner.trim() !== "") return "A script with a src must not also contain inline code"
      if (/\stype\s*=\s*["']?application\/(ld\+)?json/i.test(open[2])) {
        try {
          JSON.parse(inner)
        } catch {
          return "JSON script content is not valid JSON"
        }
      }
    }
    index += close.index + close[0].length
  }
  return null
}

export function validateHeadTagMarkup(input: unknown, mode: Mode = "strict"): HeadTagValidation {
  if (typeof input !== "string") return fail("Tag content is required")
  const trimmed = input.trim()
  if (!trimmed) return fail("Tag content is required")
  if (trimmed.length > MAX_HEAD_TAG_LENGTH) return fail(`Tag content must be ${MAX_HEAD_TAG_LENGTH} characters or fewer`)
  if (!trimmed.startsWith("<") || !trimmed.endsWith(">")) return fail("Invalid HTML tag format. Must start with < and end with >")
  const tagNames: string[] = []
  const error = scan(trimmed, TOP_LEVEL_TAGS, mode, tagNames, 0)
  if (error) return fail(error)
  if (tagNames.length === 0) return fail("No HTML tag found")
  return { ok: true, normalized: trimmed, tagNames }
}

export function isHeadTagSafeToRender(content: unknown): boolean {
  return validateHeadTagMarkup(content, "lenient").ok
}

export function parseHeadTagType(value: unknown, fallback: HeadTagType = "meta"): HeadTagType | null {
  if (value === undefined || value === null || value === "") return fallback
  return typeof value === "string" && (HEAD_TAG_TYPES as readonly string[]).includes(value) ? (value as HeadTagType) : null
}

export function parseHeadTagDescription(value: unknown): string | null {
  if (value === undefined || value === null) return ""
  if (typeof value !== "string") return null
  const trimmed = value.trim()
  return trimmed.length <= MAX_HEAD_TAG_DESCRIPTION_LENGTH ? trimmed : null
}
