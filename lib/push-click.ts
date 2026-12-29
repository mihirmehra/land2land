import { getSafeInternalHref } from "@/lib/safe-internal-href"

/** Extracts the in-app destination from a OneSignal click event; anything unsafe resolves to "/". */
export function getPushClickHref(event: unknown): string {
  const additionalData = (event as { notification?: { additionalData?: { href?: unknown } } } | null)?.notification
    ?.additionalData
  return getSafeInternalHref(additionalData?.href)
}
