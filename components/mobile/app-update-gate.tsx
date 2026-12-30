"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import useSWR from "swr"
import { Download } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useAppPlatform } from "@/lib/median"
import { evaluateUpdate, type PlatformUpdateConfig, type UpdatePlatform } from "@/lib/app-version"

type PublicUpdateConfig = Partial<PlatformUpdateConfig>

type MedianUpdateBridge = {
  deviceInfo?: () => Promise<{ appVersion?: unknown } | undefined>
  window?: { open?: (url: string, mode: "external") => void }
}

const REFRESH_INTERVAL_MS = 15 * 60 * 1000
const BRIDGE_RETRY_MS = 500
const BRIDGE_MAX_ATTEMPTS = 20
const REMINDER_KEY_PREFIX = "land2land:update-reminder:"

function getBridge(): MedianUpdateBridge | undefined {
  const globalWindow = window as unknown as { median?: MedianUpdateBridge; gonative?: MedianUpdateBridge }
  return globalWindow.median || globalWindow.gonative
}

/** Reads the installed native version from Median's documented median.deviceInfo(). */
async function readInstalledVersion(): Promise<string | null> {
  for (let attempt = 0; attempt < BRIDGE_MAX_ATTEMPTS; attempt += 1) {
    const deviceInfo = getBridge()?.deviceInfo
    if (typeof deviceInfo === "function") {
      try {
        const info = await deviceInfo()
        return typeof info?.appVersion === "string" ? info.appVersion : null
      } catch {
        return null
      }
    }
    await new Promise((resolve) => window.setTimeout(resolve, BRIDGE_RETRY_MS))
  }
  return null
}

function openStore(url: string) {
  try {
    const open = getBridge()?.window?.open
    if (typeof open === "function") {
      open(url, "external")
      return
    }
  } catch {
    // Fall through to the browser fallback.
  }
  window.location.href = url
}

const fetchUpdateConfig = async (url: string): Promise<PublicUpdateConfig> => {
  const response = await fetch(url, { cache: "no-store" })
  if (!response.ok) throw new Error("Update check unavailable")
  return response.json()
}

function reminderKey(platform: UpdatePlatform, latest: string | undefined) {
  return `${REMINDER_KEY_PREFIX}${platform}:${latest ?? ""}`
}

/**
 * Shows an update dialog only inside the Median Android/iOS apps. Optional
 * updates can be postponed for the session; below the minimum supported version
 * the dialog cannot be dismissed. Any failure to read the version or the
 * configuration results in no dialog, never in a false block.
 */
export default function AppUpdateGate() {
  const appPlatform = useAppPlatform()
  const platform: UpdatePlatform | null =
    appPlatform === "median-android" ? "android" : appPlatform === "median-ios" ? "ios" : null

  const [installedVersion, setInstalledVersion] = useState<string | null>(null)
  const [postponed, setPostponed] = useState(false)
  const checkingVersion = useRef(false)

  const { data: config } = useSWR<PublicUpdateConfig>(
    platform ? `/api/app/version?platform=${platform}` : null,
    fetchUpdateConfig,
    {
      refreshInterval: REFRESH_INTERVAL_MS,
      revalidateOnFocus: true,
      focusThrottleInterval: 60_000,
      dedupingInterval: 30_000,
      shouldRetryOnError: true,
      errorRetryCount: 3,
    },
  )

  const refreshInstalledVersion = useCallback(async () => {
    if (checkingVersion.current) return
    checkingVersion.current = true
    try {
      const version = await readInstalledVersion()
      if (version) setInstalledVersion(version)
    } finally {
      checkingVersion.current = false
    }
  }, [])

  useEffect(() => {
    if (!platform) return
    void refreshInstalledVersion()
    const onVisible = () => {
      if (document.visibilityState === "visible") void refreshInstalledVersion()
    }
    document.addEventListener("visibilitychange", onVisible)
    return () => document.removeEventListener("visibilitychange", onVisible)
  }, [platform, refreshInstalledVersion])

  useEffect(() => {
    if (!platform) return
    try {
      setPostponed(window.sessionStorage.getItem(reminderKey(platform, config?.latest_version)) === "true")
    } catch {
      setPostponed(false)
    }
  }, [platform, config?.latest_version])

  const status = platform ? evaluateUpdate(platform, installedVersion, config) : "none"
  const mandatory = status === "mandatory"

  // Keep the Android hardware back button from leaving a mandatory update screen.
  useEffect(() => {
    if (!mandatory) return
    window.history.pushState({ updateRequired: true }, "", window.location.href)
    const keepOnUpdate = () => window.history.pushState({ updateRequired: true }, "", window.location.href)
    window.addEventListener("popstate", keepOnUpdate)
    return () => window.removeEventListener("popstate", keepOnUpdate)
  }, [mandatory])

  if (!platform || status === "none" || !config?.store_url) return null
  if (status === "optional" && postponed) return null

  const postpone = () => {
    setPostponed(true)
    try {
      window.sessionStorage.setItem(reminderKey(platform, config.latest_version), "true")
    } catch {
      // The dialog still closes when session storage is unavailable.
    }
  }

  const releaseNotes = config.release_notes?.trim()

  return (
    <Dialog open onOpenChange={(open) => !open && !mandatory && postpone()}>
      <DialogContent
        showCloseButton={false}
        className="z-[100] max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] overflow-y-auto"
        onEscapeKeyDown={(event) => mandatory && event.preventDefault()}
        onPointerDownOutside={(event) => mandatory && event.preventDefault()}
        onInteractOutside={(event) => mandatory && event.preventDefault()}
      >
        <DialogHeader className="items-center text-center sm:text-center">
          <span className="mb-1 flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Download className="size-6" aria-hidden="true" />
          </span>
          <DialogTitle className="text-balance text-xl">
            {mandatory ? "Update Required" : "A New Version of Land2Land Is Available"}
          </DialogTitle>
          <DialogDescription className="text-pretty leading-relaxed">
            {mandatory
              ? "Your current version of Land2Land is outdated. Please update the application to the latest version to continue using Land2Land."
              : "We've improved Land2Land to give you a better experience. Update now to enjoy the latest improvements and features."}
          </DialogDescription>
        </DialogHeader>
        {releaseNotes && (
          <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm leading-relaxed">
            <p className="mb-1 font-medium">What&apos;s new</p>
            <p className="whitespace-pre-line text-muted-foreground">{releaseNotes}</p>
          </div>
        )}
        <DialogFooter className="flex-col gap-2 sm:flex-col sm:space-x-0">
          <Button size="lg" className="w-full" onClick={() => openStore(config.store_url!)}>
            Update Now
          </Button>
          {!mandatory && (
            <Button size="lg" variant="ghost" className="w-full" onClick={postpone}>
              Remind Me Later
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
