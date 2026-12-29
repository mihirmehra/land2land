"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { useAppPlatform } from "@/lib/median"
import { getPushClickHref } from "@/lib/push-click"

type WebNotifications = {
  addEventListener: (type: "click", listener: (event: unknown) => void) => void
  removeEventListener: (type: "click", listener: (event: unknown) => void) => void
}

// Web push only: when a notification is clicked while the site is open, route to its in-app page.
// Median apps open the push `url` natively (including cold start), so nothing runs there.
export default function PushClickRouter() {
  const router = useRouter()
  const platform = useAppPlatform()

  useEffect(() => {
    if (platform !== "web") return
    let notifications: WebNotifications | undefined
    const onClick = (event: unknown) => router.push(getPushClickHref(event))

    window.OneSignalDeferred = window.OneSignalDeferred || []
    window.OneSignalDeferred.push((oneSignal) => {
      notifications = (oneSignal as unknown as { Notifications?: WebNotifications }).Notifications
      notifications?.addEventListener("click", onClick)
    })
    return () => notifications?.removeEventListener("click", onClick)
  }, [platform, router])

  return null
}
