"use client"

import { useEffect, useRef } from "react"
import { ensureWidgetReady, isWidgetConfigured, mountCaptcha } from "./msg91-widget"

/**
 * Places the MSG91 "I am human" check in the form, above the submit button.
 * The widget is initialised on mount so the check is visible before the user
 * taps Send OTP. Renders nothing when MSG91 is not configured.
 */
export function Msg91Captcha() {
  const hostRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const host = hostRef.current
    if (!host || !isWidgetConfigured()) return
    const unmount = mountCaptcha(host)
    ensureWidgetReady().catch(() => {})
    return unmount
  }, [])

  return <div ref={hostRef} className="flex justify-center empty:hidden has-[#msg91-captcha-container:empty]:hidden" role="group" aria-label="Human verification" />
}
