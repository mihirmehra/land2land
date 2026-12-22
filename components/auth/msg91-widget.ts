"use client"

/**
 * Browser side of the MSG91 OTP Widget (https://docs.msg91.com/otp-widget).
 *
 * The widget runs headless (`exposeMethods: true`): the SDK only exposes
 * window.sendOtp / retryOtp / verifyOtp and Land2Land keeps its own OTP UI.
 * Nothing returned here is trusted by the server on its own; the access token
 * from verifyOtp is re-validated with MSG91 before a session is created.
 */

const SDK_URLS = ["https://verify.msg91.com/otp-provider.js", "https://verify.phone91.com/otp-provider.js"]
const METHODS_READY_TIMEOUT_MS = 12_000
const WIDGET_CALL_TIMEOUT_MS = 30_000

type WidgetSuccess = (data: unknown) => void
type WidgetFailure = (error: unknown) => void

interface WidgetWindow extends Window {
  initSendOTP?: (configuration: Record<string, unknown>) => void
  sendOtp?: (identifier: string, onSuccess?: WidgetSuccess, onFailure?: WidgetFailure) => void
  retryOtp?: (channel: string | null, onSuccess?: WidgetSuccess, onFailure?: WidgetFailure, reqId?: string) => void
  verifyOtp?: (otp: string | number, onSuccess?: WidgetSuccess, onFailure?: WidgetFailure, reqId?: string) => void
}

export class WidgetError extends Error {
  constructor(
    message: string,
    readonly code: "load_failed" | "not_configured" | "rejected" | "timeout",
    /** The reason MSG91 gave for rejecting the call, when it gave one. */
    readonly detail?: string,
  ) {
    super(message)
  }
}

/** MSG91 reports failures as a string, an array of strings, or { message }. */
function failureDetail(data: unknown): string | undefined {
  if (typeof data === "string") return data.trim() || undefined
  if (Array.isArray(data)) {
    const parts = data.map(failureDetail).filter((part): part is string => Boolean(part))
    return parts.length ? parts.join(" ") : undefined
  }
  if (data && typeof data === "object") {
    const record = data as { message?: unknown; error?: unknown }
    return failureDetail(record.message) ?? failureDetail(record.error)
  }
  return undefined
}

function rejection(operation: string, data: unknown): WidgetError {
  const detail = failureDetail(data)
  console.warn(`[msg91] ${operation} rejected${detail ? `: ${detail}` : ""}`)
  return new WidgetError(detail ?? "rejected", "rejected", detail)
}

const CAPTCHA_CONTAINER_ID = "msg91-captcha-container"

let readyPromise: Promise<void> | null = null

/** The MSG91 widget sends a 4-digit code unless the widget is configured otherwise in the MSG91 dashboard. */
export const MSG91_OTP_LENGTH = 4

export function isWidgetConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_MSG91_WIDGET_ID && process.env.NEXT_PUBLIC_MSG91_WIDGET_TOKEN)
}

/**
 * MSG91 rejects sendOtp with 403 when the widget has captcha enabled and the
 * challenge is not completed. The captcha renders into one persistent element
 * that stays hidden until a form places it above its submit button with
 * mountCaptcha, so the "I am human" check is visible before the user sends.
 */
function getCaptchaContainer(): HTMLElement {
  let container = document.getElementById(CAPTCHA_CONTAINER_ID)
  if (!container) {
    container = document.createElement("div")
    container.id = CAPTCHA_CONTAINER_ID
    container.style.cssText = "display:none;justify-content:center"
    document.body.appendChild(container)
  }
  return container
}

function ensureCaptchaContainer(): string {
  return getCaptchaContainer().id
}

/** Moves the captcha into `host` and shows it. The returned function hides it again. */
export function mountCaptcha(host: HTMLElement): () => void {
  const container = getCaptchaContainer()
  host.appendChild(container)
  container.style.display = "flex"
  return () => {
    container.style.display = "none"
    document.body.appendChild(container)
  }
}

function widgetWindow(): WidgetWindow {
  return window as WidgetWindow
}

function loadScript(url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[data-msg91-widget="${url}"]`)
    if (existing) existing.remove()

    const script = document.createElement("script")
    script.src = url
    script.async = true
    script.dataset.msg91Widget = url
    script.onload = () => resolve()
    script.onerror = () => {
      script.remove()
      reject(new Error(`Could not load ${url}`))
    }
    document.head.appendChild(script)
  })
}

async function loadSdk(): Promise<void> {
  if (typeof widgetWindow().initSendOTP === "function") return
  let lastError: unknown
  for (const url of SDK_URLS) {
    try {
      await loadScript(url)
      if (typeof widgetWindow().initSendOTP === "function") return
    } catch (error) {
      lastError = error
    }
  }
  throw new WidgetError(
    lastError instanceof Error ? lastError.message : "The verification service could not be loaded.",
    "load_failed",
  )
}

function waitForMethods(): Promise<void> {
  return new Promise((resolve, reject) => {
    const started = Date.now()
    const check = () => {
      const w = widgetWindow()
      if (typeof w.sendOtp === "function" && typeof w.retryOtp === "function" && typeof w.verifyOtp === "function") {
        resolve()
        return
      }
      if (Date.now() - started > METHODS_READY_TIMEOUT_MS) {
        reject(new WidgetError("The verification service did not become ready.", "timeout"))
        return
      }
      window.setTimeout(check, 100)
    }
    check()
  })
}

/** Loads the SDK once and initialises it once. Failed attempts can be retried. */
export function ensureWidgetReady(): Promise<void> {
  if (readyPromise) return readyPromise

  const widgetId = process.env.NEXT_PUBLIC_MSG91_WIDGET_ID
  const tokenAuth = process.env.NEXT_PUBLIC_MSG91_WIDGET_TOKEN
  if (!widgetId || !tokenAuth) {
    return Promise.reject(new WidgetError("The verification service is not configured.", "not_configured"))
  }

  const attempt = (async () => {
    await loadSdk()
    // Per-call callbacks are used below; the global ones stay empty so every
    // result is handled exactly once.
    widgetWindow().initSendOTP?.({
      widgetId,
      tokenAuth,
      exposeMethods: true,
      captchaRenderId: ensureCaptchaContainer(),
      success: () => {},
      failure: () => {},
    })
    await waitForMethods()
  })()

  readyPromise = attempt
  attempt.catch(() => {
    if (readyPromise === attempt) readyPromise = null
  })
  return attempt
}

function messageOf(data: unknown): string | null {
  if (!data || typeof data !== "object") return null
  const message = (data as { message?: unknown }).message
  return typeof message === "string" && message.trim() ? message.trim() : null
}

function isSuccess(data: unknown): boolean {
  return !!data && typeof data === "object" && (data as { type?: unknown }).type === "success"
}

function callWidget(
  operation: string,
  invoke: (onSuccess: WidgetSuccess, onFailure: WidgetFailure) => void,
): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let settled = false
    const timer = window.setTimeout(() => {
      if (settled) return
      settled = true
      reject(new WidgetError("The verification service did not respond.", "timeout"))
    }, WIDGET_CALL_TIMEOUT_MS)

    const finish = (action: () => void) => {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      action()
    }

    try {
      invoke(
        (data) => finish(() => (isSuccess(data) || data === undefined ? resolve(data) : reject(rejection(operation, data)))),
        (data) => finish(() => reject(rejection(operation, data))),
      )
    } catch {
      finish(() => reject(new WidgetError("The verification service failed.", "load_failed")))
    }
  })
}

/** Sends an OTP. `identifier` is the number with country code and no "+". Returns MSG91's request id. */
export async function sendWidgetOtp(identifier: string): Promise<string> {
  await ensureWidgetReady()
  const data = await callWidget("sendOtp", (ok, fail) => widgetWindow().sendOtp?.(identifier, ok, fail))
  const reqId = messageOf(data)
  if (!reqId) throw new WidgetError("The verification service returned no request id.", "rejected")
  return reqId
}

/** Re-sends the OTP for an earlier request. A null channel uses the widget's default channel. */
export async function retryWidgetOtp(reqId: string): Promise<void> {
  await ensureWidgetReady()
  await callWidget("retryOtp", (ok, fail) => widgetWindow().retryOtp?.(null, ok, fail, reqId))
}

/** Verifies the OTP and returns the MSG91 access token (JWT) for server-side validation. */
export async function verifyWidgetOtp(otp: string, reqId: string): Promise<string> {
  await ensureWidgetReady()
  const data = await callWidget("verifyOtp", (ok, fail) => widgetWindow().verifyOtp?.(otp, ok, fail, reqId))
  const token = messageOf(data)
  if (!token) throw new WidgetError("The verification service returned no access token.", "rejected")
  return token
}
