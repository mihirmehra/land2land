"use client"

import { useEffect, useRef } from "react"
import useSWR from "swr"
import { useAppPlatform } from "@/lib/median"

type OneSignalWeb = { login: (id: string) => Promise<void> | void; logout: () => Promise<void> | void }

declare global {
  interface Window {
    OneSignalDeferred?: Array<(oneSignal: OneSignalWeb) => void>
  }
}

const fetchCurrentUserId = async (url: string): Promise<string | null> => {
  const response = await fetch(url, { credentials: "include", cache: "no-store" })
  if (!response.ok) return null
  const data = await response.json()
  return data?.user?.id ? String(data.user.id) : null
}

// Links this device's push subscription to the signed-in user (OneSignal external id)
// so the server can target all of that user's devices, and unlinks it on sign-out.
export default function PushIdentitySync() {
  const platform = useAppPlatform()
  const { data: userId } = useSWR("/api/auth/me", fetchCurrentUserId, {
    revalidateOnFocus: true,
    shouldRetryOnError: false,
  })
  const linkedId = useRef<string | null>(null)

  useEffect(() => {
    if (userId === undefined || !platform) return
    if (userId === linkedId.current) return
    const previous = linkedId.current
    linkedId.current = userId ?? null

    const apply = (login: (id: string) => void, logout: () => void) => {
      try {
        if (userId) login(userId)
        else if (previous) logout()
      } catch {
        // Push linking must never disturb the app.
      }
    }

    if (platform === "web") {
      window.OneSignalDeferred = window.OneSignalDeferred || []
      window.OneSignalDeferred.push((oneSignal) =>
        apply(
          (id) => void oneSignal.login(id),
          () => void oneSignal.logout(),
        ),
      )
      return
    }

    // Median app: wait briefly for the native bridge, as median-bridge.tsx does.
    let attempts = 0
    const timer = window.setInterval(() => {
      attempts += 1
      const onesignal = (window.median || window.gonative)?.onesignal
      if (typeof onesignal?.login === "function" && typeof onesignal?.logout === "function") {
        window.clearInterval(timer)
        apply(onesignal.login, onesignal.logout)
      } else if (attempts >= 20) {
        window.clearInterval(timer)
      }
    }, 500)
    return () => window.clearInterval(timer)
  }, [userId, platform])

  return null
}
