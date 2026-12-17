"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { RefreshCw, WifiOff } from "lucide-react"
import { Button } from "@/components/ui/button"

const HEALTH_CHECK_TIMEOUT_MS = 5000

function getReturnPath() {
  const candidate = new URLSearchParams(window.location.search).get("returnTo")
  if (!candidate || !candidate.startsWith("/") || candidate.startsWith("//") || candidate === "/offline") {
    return "/"
  }
  return candidate
}

async function checkApplicationHealth() {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), HEALTH_CHECK_TIMEOUT_MS)

  try {
    const response = await fetch("/api/health", {
      method: "GET",
      cache: "no-store",
      credentials: "same-origin",
      signal: controller.signal,
    })
    return response.ok
  } finally {
    window.clearTimeout(timeout)
  }
}

export default function OfflineConnectionScreen({
  active = true,
  overlay = false,
  onRecovered,
}: {
  active?: boolean
  overlay?: boolean
  onRecovered?: () => void
}) {
  const [checking, setChecking] = useState(true)
  const [heading, setHeading] = useState("Checking your connection")
  const [message, setMessage] = useState("Checking your connection…")
  const inFlight = useRef(false)
  const retryQueued = useRef(false)
  const mounted = useRef(false)

  const recover = useCallback(async (manual = false) => {
    if (inFlight.current) {
      retryQueued.current = true
      return
    }
    inFlight.current = true
    if (mounted.current) {
      setChecking(true)
      setHeading("Checking your connection")
      if (manual) setMessage("Checking connection…")
    }

    try {
      const healthy = await checkApplicationHealth()
      if (!healthy) throw new Error("server")

      if (overlay) {
        onRecovered?.()
      } else {
        window.location.replace(getReturnPath())
      }
    } catch (error) {
      if (!mounted.current) return
      if (navigator.onLine === false) {
        setHeading("No internet connection")
        setMessage("Your device appears to be offline. Reconnect to Wi-Fi or mobile data, then try again.")
      } else if (error instanceof DOMException && error.name === "AbortError") {
        setHeading("Connection check timed out")
        setMessage("The connection check took too long. Please try again.")
      } else {
        setHeading("Connection problem")
        setMessage("We couldn’t reach Land2Land. Your internet connection or our server may be temporarily unavailable. Please try again shortly.")
      }
      setChecking(false)
    } finally {
      inFlight.current = false
      if (retryQueued.current && mounted.current) {
        retryQueued.current = false
        window.setTimeout(() => void recover(), 0)
      }
    }
  }, [overlay, onRecovered])

  useEffect(() => {
    if (!active) return
    mounted.current = true
    if (navigator.onLine === false) {
      setChecking(false)
      setHeading("No internet connection")
      setMessage("Your device appears to be offline. Reconnect to Wi-Fi or mobile data, then try again.")
    } else {
      void recover()
    }

    const onOnline = () => void recover()
    const onOffline = () => {
      setChecking(false)
      setHeading("No internet connection")
      setMessage("Your device appears to be offline. Reconnect to Wi-Fi or mobile data, then try again.")
    }
    const onResume = () => {
      if (document.visibilityState === "visible") void recover()
    }
    window.addEventListener("online", onOnline)
    window.addEventListener("offline", onOffline)
    document.addEventListener("visibilitychange", onResume)
    window.addEventListener("focus", onResume)

    return () => {
      mounted.current = false
      retryQueued.current = false
      window.removeEventListener("online", onOnline)
      window.removeEventListener("offline", onOffline)
      document.removeEventListener("visibilitychange", onResume)
      window.removeEventListener("focus", onResume)
    }
  }, [active, recover])

  if (!active) return null

  return (
    <main className={`flex flex-col items-center justify-center px-6 py-16 text-center ${overlay ? "fixed inset-0 z-[100] min-h-dvh bg-background" : "min-h-[70dvh]"}`}>
      <div className="flex size-20 items-center justify-center rounded-full bg-primary/10">
        {checking ? (
          <RefreshCw className="size-9 animate-spin text-primary" aria-hidden="true" />
        ) : (
          <WifiOff className="size-9 text-primary" aria-hidden="true" />
        )}
      </div>
      <h1 className="mt-6 text-balance text-2xl font-semibold text-foreground">{heading}</h1>
      <p className="mt-3 max-w-sm text-pretty leading-relaxed text-muted-foreground" role="status" aria-live="polite">
        {message}
      </p>
      <Button onClick={() => void recover(true)} className="mt-8" size="lg" disabled={checking}>
        {checking ? (
          <RefreshCw className="animate-spin" data-icon="inline-start" aria-hidden="true" />
        ) : (
          <RefreshCw data-icon="inline-start" aria-hidden="true" />
        )}
        {checking ? "Checking connection…" : "Retry"}
      </Button>
    </main>
  )
}
