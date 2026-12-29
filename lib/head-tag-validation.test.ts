import { describe, expect, it } from "vitest"
import {
  isHeadTagSafeToRender,
  parseHeadTagType,
  validateHeadTagMarkup,
} from "@/lib/head-tag-validation"

describe("validateHeadTagMarkup (strict)", () => {
  it("accepts common head tags", () => {
    const valid = [
      '<meta name="google-site-verification" content="abc123" />',
      '<meta property="og:title" content="Land2Land" />',
      '<link rel="preconnect" href="https://fonts.googleapis.com" crossorigin />',
      '<script async src="https://www.googletagmanager.com/gtag/js?id=G-XXXX"></script>',
      "<script>window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments)}</script>",
      '<script type="application/ld+json">{"@context":"https://schema.org"}</script>',
      "<style>.banner{color:red}</style>",
      '<noscript><iframe src="https://www.googletagmanager.com/ns.html?id=GTM-X" height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>',
      '<meta name="a" content="1" /><meta name="b" content="2" />',
    ]
    for (const markup of valid) {
      const result = validateHeadTagMarkup(markup)
      expect(result, markup).toMatchObject({ ok: true })
    }
  })

  it("rejects non-string, empty and oversized input", () => {
    expect(validateHeadTagMarkup(undefined).ok).toBe(false)
    expect(validateHeadTagMarkup("   ").ok).toBe(false)
    expect(validateHeadTagMarkup(`<style>${"a".repeat(21_000)}</style>`).ok).toBe(false)
    expect(validateHeadTagMarkup("just text").ok).toBe(false)
  })

  it("rejects elements that are not allowed in the head", () => {
    for (const markup of [
      '<img src="x" onerror="alert(1)">',
      '<iframe src="https://evil.example"></iframe>',
      '<base href="https://evil.example/">',
      '<object data="x"></object>',
      "<svg onload=alert(1)></svg>",
    ]) {
      expect(validateHeadTagMarkup(markup).ok, markup).toBe(false)
    }
  })

  it("rejects event handlers and unknown attributes", () => {
    expect(validateHeadTagMarkup('<meta name="a" content="b" onload="alert(1)" />').ok).toBe(false)
    expect(validateHeadTagMarkup('<link rel="stylesheet" href="/a.css" onerror="x()" />').ok).toBe(false)
    expect(validateHeadTagMarkup('<meta name="a" content="b" formaction="x" />').ok).toBe(false)
  })

  it("rejects dangerous URL schemes, including obfuscated ones", () => {
    for (const href of [
      "javascript:alert(1)",
      " JaVaScRiPt:alert(1)",
      "java\tscript:alert(1)",
      "data:text/html;base64,AAAA",
      "vbscript:x",
      "&#106;avascript:alert(1)",
      "javascript&colon;alert(1)",
    ]) {
      expect(validateHeadTagMarkup(`<link rel="stylesheet" href="${href}" />`).ok, href).toBe(false)
    }
    expect(validateHeadTagMarkup('<script src="data:text/javascript,alert(1)"></script>').ok).toBe(false)
  })

  it("accepts relative and protocol-relative URLs", () => {
    expect(validateHeadTagMarkup('<link rel="icon" href="/favicon.ico" />').ok).toBe(true)
    expect(validateHeadTagMarkup('<script src="//cdn.example.com/a.js"></script>').ok).toBe(true)
  })

  it("rejects meta refresh and cookie setting", () => {
    expect(validateHeadTagMarkup('<meta http-equiv="refresh" content="0;url=https://evil.example" />').ok).toBe(false)
    expect(validateHeadTagMarkup('<meta http-equiv="set-cookie" content="a=b" />').ok).toBe(false)
    expect(validateHeadTagMarkup('<meta http-equiv="X-UA-Compatible" content="IE=edge" />').ok).toBe(true)
  })

  it("rejects unsafe script types and mixed src plus inline code", () => {
    expect(validateHeadTagMarkup('<script type="text/vbscript">x</script>').ok).toBe(false)
    expect(validateHeadTagMarkup('<script src="https://a.example/x.js">alert(1)</script>').ok).toBe(false)
    expect(validateHeadTagMarkup('<script type="application/ld+json">{not json}</script>').ok).toBe(false)
  })

  it("rejects unclosed tags, stray text and trailing junk", () => {
    expect(validateHeadTagMarkup("<script>alert(1)").ok).toBe(false)
    expect(validateHeadTagMarkup('<meta name="a" content="b" /> hello <meta name="c" content="d" />').ok).toBe(false)
    expect(validateHeadTagMarkup('<meta name="a" content="b" /><div>x</div>').ok).toBe(false)
  })

  it("rejects unsafe CSS", () => {
    expect(validateHeadTagMarkup("<style>@import url(javascript:alert(1));</style>").ok).toBe(false)
    expect(validateHeadTagMarkup("<style>a{width:expression(alert(1))}</style>").ok).toBe(false)
  })

  it("rejects noscript containing scripts", () => {
    expect(validateHeadTagMarkup("<noscript><script>alert(1)</script></noscript>").ok).toBe(false)
  })
})

describe("isHeadTagSafeToRender (lenient)", () => {
  it("keeps legitimate tags with unusual attributes", () => {
    expect(isHeadTagSafeToRender('<script type="text/partytown" src="https://a.example/x.js"></script>')).toBe(true)
    expect(isHeadTagSafeToRender('<meta name="x" content="y" data-foo="1" custom="z" />')).toBe(true)
  })

  it("still blocks anything that executes outside an approved script", () => {
    expect(isHeadTagSafeToRender('<img src="x" onerror="alert(1)">')).toBe(false)
    expect(isHeadTagSafeToRender('<meta name="a" content="b" onclick="x()" />')).toBe(false)
    expect(isHeadTagSafeToRender('<link rel="x" href="javascript:alert(1)" />')).toBe(false)
    expect(isHeadTagSafeToRender("<iframe src=\"https://evil.example\"></iframe>")).toBe(false)
    expect(isHeadTagSafeToRender(42)).toBe(false)
  })
})

describe("parseHeadTagType", () => {
  it("defaults, accepts known types and rejects others", () => {
    expect(parseHeadTagType(undefined)).toBe("meta")
    expect(parseHeadTagType("script")).toBe("script")
    expect(parseHeadTagType("iframe")).toBeNull()
    expect(parseHeadTagType(5)).toBeNull()
  })
})
