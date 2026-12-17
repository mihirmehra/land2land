"use client"

import { useCallback, useEffect, useState } from "react"
import OfflineConnectionScreen from "@/components/mobile/offline-connection-screen"

const CONFIRM_ATTEMPTS = 3
const CONFIRM_DELAY_MS = 2500

function isPaymentInProgress() {
  return Boolean(document.querySelector(".razorpay-container, iframe[src*='razorpay']"))
}

async function healthCheckPasses() {
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), 6000)
  try {
    const response = await fetch("/api/health", { cache: "no-store", credentials: "same-origin", signal: controller.signal })
    return response.ok
  } catch {
    return false
  } finally {
    window.clearTimeout(timeout)
  }
}

// The offline screen is shown only after the browser reports no network AND repeated
// health checks fail. A slow request, a tab switch or a payment popup never triggers it.
export default function ConnectivityRecoveryController() {
  const [offline, setOffline] = useState(false)

  const confirmOffline = useCallback(async () => {
    if (navigator.onLine !== false) return
    for (let attempt = 0; attempt < CONFIRM_ATTEMPTS; attempt++) {
      if (navigator.onLine !== false || (await healthCheckPasses())) return
      await new Promise((resolve) => window.setTimeout(resolve, CONFIRM_DELAY_MS))
    }
    if (navigator.onLine === false && !isPaymentInProgress()) setOffline(true)
  }, [])

  useEffect(() => {
    const handleOnline = () => setOffline(false)
    void confirmOffline()
    window.addEventListener("offline", confirmOffline)
    window.addEventListener("online", handleOnline)
    return () => {
      window.removeEventListener("offline", confirmOffline)
      window.removeEventListener("online", handleOnline)
    }
  }, [confirmOffline])

  return <OfflineConnectionScreen active={offline} overlay onRecovered={() => setOffline(false)} />
}
