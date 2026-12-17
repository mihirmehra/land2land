"use client"

import { useEffect, useRef, useState } from "react"
import { usePathname } from "next/navigation"
import { RefreshCw } from "lucide-react"

/**
 * PullToRefresh
 *
 * Adds a native-feeling pull-to-refresh gesture, but ONLY when the site is
 * running inside the Median.co native wrapper or an installed PWA
 * (detected via the `.median-app` / `.pwa-standalone` classes that
 * MedianBridge sets on <html>). On the regular website this renders nothing
 * and attaches no listeners, so desktop / mobile-web behaviour is unchanged.
 */

const THRESHOLD = 72 // px the user must pull before a refresh triggers
const MAX_PULL = 120 // clamp so the indicator never travels too far

export default function PullToRefresh() {
  const pathname = usePathname()
  const isPropertyForm = /\/properties\/(?:new|[^/]+\/edit)(?:\/|$)/.test(pathname || "")
  const [enabled, setEnabled] = useState(false)
  const [pull, setPull] = useState(0)
  const [refreshing, setRefreshing] = useState(false)

  const startY = useRef(0)
  const tracking = useRef(false)
  const formGestureStart = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    const root = document.documentElement
    const isApp = root.classList.contains("median-app") || root.classList.contains("pwa-standalone")
    setEnabled(isApp)
  }, [])

  useEffect(() => {
    const root = document.documentElement
    if (isPropertyForm) {
      root.classList.add("property-form-page")
    } else {
      root.classList.remove("property-form-page")
    }
    return () => root.classList.remove("property-form-page")
  }, [isPropertyForm])

  useEffect(() => {
    if (!isPropertyForm) return

    const onFormTouchStart = (event: TouchEvent) => {
      const target = event.target instanceof Element ? event.target : null
      if (!target?.closest(".property-submission-form")) {
        formGestureStart.current = null
        return
      }
      const touch = event.touches[0]
      formGestureStart.current = touch ? { x: touch.clientX, y: touch.clientY } : null
    }

    const onFormTouchMove = (event: TouchEvent) => {
      const start = formGestureStart.current
      const target = event.target instanceof Element ? event.target : null
      const form = target?.closest(".property-submission-form")
      const touch = event.touches[0]
      if (!start || !form || !touch) return

      const deltaY = touch.clientY - start.y
      const deltaX = touch.clientX - start.x
      if (deltaY <= 0 || Math.abs(deltaY) <= Math.abs(deltaX) || window.scrollY > 0) return

      let parent: Element | null = target
      while (parent && parent !== form.parentElement) {
        if (parent.scrollHeight > parent.clientHeight && parent.scrollTop > 0) return
        if (parent === form) break
        parent = parent.parentElement
      }

      if (event.cancelable) event.preventDefault()
    }

    const onFormTouchEnd = () => {
      formGestureStart.current = null
    }

    document.addEventListener("touchstart", onFormTouchStart, { capture: true, passive: true })
    document.addEventListener("touchmove", onFormTouchMove, { capture: true, passive: false })
    document.addEventListener("touchend", onFormTouchEnd, { capture: true, passive: true })
    document.addEventListener("touchcancel", onFormTouchEnd, { capture: true, passive: true })
    return () => {
      document.removeEventListener("touchstart", onFormTouchStart, true)
      document.removeEventListener("touchmove", onFormTouchMove, true)
      document.removeEventListener("touchend", onFormTouchEnd, true)
      document.removeEventListener("touchcancel", onFormTouchEnd, true)
    }
  }, [isPropertyForm])

  useEffect(() => {
    if (!enabled || isPropertyForm) return

    const onTouchStart = (e: TouchEvent) => {
      // Only begin tracking when the page is scrolled to the very top.
      if (window.scrollY > 0 || refreshing) {
        tracking.current = false
        return
      }
      tracking.current = true
      startY.current = e.touches[0].clientY
    }

    const onTouchMove = (e: TouchEvent) => {
      if (!tracking.current || refreshing) return
      const delta = e.touches[0].clientY - startY.current
      if (delta <= 0) {
        setPull(0)
        return
      }
      // Apply resistance so the pull feels rubbery and controlled.
      const resisted = Math.min(MAX_PULL, delta * 0.5)
      setPull(resisted)
    }

    const onTouchEnd = () => {
      if (!tracking.current) return
      tracking.current = false
      if (pull >= THRESHOLD && !refreshing) {
        setRefreshing(true)
        setPull(THRESHOLD)
        // Small delay so the spinner is visible before the reload.
        window.setTimeout(() => window.location.reload(), 400)
      } else {
        setPull(0)
      }
    }

    document.addEventListener("touchstart", onTouchStart, { passive: true })
    document.addEventListener("touchmove", onTouchMove, { passive: true })
    document.addEventListener("touchend", onTouchEnd, { passive: true })

    return () => {
      document.removeEventListener("touchstart", onTouchStart)
      document.removeEventListener("touchmove", onTouchMove)
      document.removeEventListener("touchend", onTouchEnd)
    }
  }, [enabled, isPropertyForm, pull, refreshing])

  if (!enabled || isPropertyForm) return null

  const progress = Math.min(1, pull / THRESHOLD)
  const visible = pull > 0 || refreshing

  return (
    <div
      aria-hidden={!visible}
      className="pointer-events-none fixed left-0 right-0 top-0 z-[60] flex justify-center md:hidden"
      style={{
        paddingTop: "env(safe-area-inset-top, 0px)",
        transform: `translateY(${visible ? pull : 0}px)`,
        opacity: visible ? 1 : 0,
        transition: tracking.current ? "none" : "transform 0.25s ease, opacity 0.25s ease",
      }}
    >
      <div className="mt-2 flex h-9 w-9 items-center justify-center rounded-full bg-card shadow-md">
        <RefreshCw
          size={18}
          className={`text-primary ${refreshing ? "animate-spin" : ""}`}
          style={{ transform: refreshing ? undefined : `rotate(${progress * 270}deg)` }}
        />
      </div>
    </div>
  )
}
