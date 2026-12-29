"use client"

import { useCallback, useSyncExternalStore } from "react"
import { MAX_COMPARE, parseCompareIds } from "@/lib/property-compare"

const STORAGE_KEY = "land2land:compare"
const EMPTY: string[] = []

let cachedRaw: string | null = null
let cachedIds: string[] = EMPTY
const listeners = new Set<() => void>()

function readIds(): string[] {
  if (typeof window === "undefined") return EMPTY
  let raw: string | null = null
  try {
    raw = window.sessionStorage.getItem(STORAGE_KEY)
  } catch {
    return cachedIds
  }
  if (raw === cachedRaw) return cachedIds
  cachedRaw = raw
  cachedIds = raw ? parseCompareIds(raw) : EMPTY
  return cachedIds
}

function writeIds(ids: string[]) {
  const next = parseCompareIds(ids.join(","))
  try {
    window.sessionStorage.setItem(STORAGE_KEY, next.join(","))
  } catch {
    cachedRaw = next.join(",")
    cachedIds = next
  }
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  window.addEventListener("storage", listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", listener)
  }
}

export function useCompare() {
  const ids = useSyncExternalStore(subscribe, readIds, () => EMPTY)

  const has = useCallback((id: string) => ids.includes(id.toLowerCase()), [ids])

  /** Returns false when the comparison is already full. */
  const add = useCallback((id: string) => {
    const current = readIds()
    const normalized = id.toLowerCase()
    if (current.includes(normalized)) return true
    if (current.length >= MAX_COMPARE) return false
    writeIds([...current, normalized])
    return true
  }, [])

  const remove = useCallback((id: string) => {
    writeIds(readIds().filter((existing) => existing !== id.toLowerCase()))
  }, [])

  const clear = useCallback(() => writeIds([]), [])

  return { ids, has, add, remove, clear, isFull: ids.length >= MAX_COMPARE }
}
