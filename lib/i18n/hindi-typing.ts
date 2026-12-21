import { transliterateToHindi } from "@/lib/i18n/google-api"

type TextField = HTMLInputElement | HTMLTextAreaElement

const TEXT_INPUT_TYPES = new Set(["text", "search", ""])
const LATIN_INPUT_MODES = new Set(["email", "url", "tel", "numeric", "decimal"])
const LATIN_AUTOCOMPLETE = /email|username|password|tel|url|one-time-code|cc-|postal-code/i
const LATIN_FIELD_NAME = /email|e-mail|phone|mobile|otp|pass|url|website|link|pin|zip|gst|pan|ifsc|aadha|upi|account|code|coupon|slug|username/i
const WORD_DELIMITER = /[\s.,!?;:।)\]}"']/
const LATIN_WORD = /^[A-Za-z]+$/

let applyingValue = false

function fieldDescriptor(el: TextField) {
  return `${el.name} ${el.id} ${el.getAttribute("aria-label") ?? ""} ${el.placeholder ?? ""}`
}

function isEligible(target: EventTarget | null): target is TextField {
  if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) return false
  if (target.readOnly || target.disabled) return false
  if (target instanceof HTMLInputElement && !TEXT_INPUT_TYPES.has(target.type)) return false
  if (LATIN_INPUT_MODES.has(target.inputMode)) return false
  if (LATIN_AUTOCOMPLETE.test(target.autocomplete)) return false
  if (target.closest("[data-no-transliterate], .notranslate, [translate='no']")) return false
  return !LATIN_FIELD_NAME.test(fieldDescriptor(target))
}

// React tracks the value through the native setter, so assigning el.value alone would be lost.
function setNativeValue(el: TextField, value: string) {
  const prototype = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  Object.getOwnPropertyDescriptor(prototype, "value")?.set?.call(el, value)
  applyingValue = true
  try {
    el.dispatchEvent(new Event("input", { bubbles: true }))
  } finally {
    applyingValue = false
  }
}

function findWordBefore(value: string, end: number): { start: number; word: string } | null {
  let start = end
  while (start > 0 && !/\s/.test(value[start - 1])) start--
  const word = value.slice(start, end)
  return LATIN_WORD.test(word) ? { start, word } : null
}

async function replaceWord(el: TextField, word: string, start: number) {
  const hindi = await transliterateToHindi(word)
  if (!hindi || !el.isConnected) return

  const value = el.value
  let index = value.slice(start, start + word.length) === word ? start : -1
  if (index === -1) {
    // Earlier replacements can shift positions; find the first untouched copy of the word.
    const pattern = new RegExp(`(^|\\s)${word}(?=$|[\\s.,!?;:।])`)
    const match = pattern.exec(value)
    if (!match) return
    index = match.index + match[1].length
  }

  const hadFocus = document.activeElement === el
  const caret = el.selectionStart ?? value.length
  const next = value.slice(0, index) + hindi + value.slice(index + word.length)
  setNativeValue(el, next)

  if (hadFocus) {
    const shift = caret > index ? hindi.length - word.length : 0
    const position = Math.max(0, caret + shift)
    try {
      el.setSelectionRange(position, position)
    } catch {
      // Some input types do not expose a selection range.
    }
  }
}

function handleInput(event: Event) {
  if (applyingValue || !isEligible(event.target)) return
  const inputEvent = event as InputEvent
  if (inputEvent.isComposing) return

  const el = event.target
  const caret = el.selectionStart
  if (caret === null || caret === 0) return

  const value = el.value
  if (!WORD_DELIMITER.test(value[caret - 1])) return

  const found = findWordBefore(value, caret - 1)
  if (found) void replaceWord(el, found.word, found.start)
}

function handleBlur(event: FocusEvent) {
  if (!isEligible(event.target)) return
  const el = event.target
  const found = findWordBefore(el.value, el.value.length)
  if (found) void replaceWord(el, found.word, found.start)
}

export function startHindiTyping(): () => void {
  document.addEventListener("input", handleInput, true)
  document.addEventListener("compositionend", handleInput, true)
  document.addEventListener("focusout", handleBlur, true)
  return () => {
    document.removeEventListener("input", handleInput, true)
    document.removeEventListener("compositionend", handleInput, true)
    document.removeEventListener("focusout", handleBlur, true)
  }
}
