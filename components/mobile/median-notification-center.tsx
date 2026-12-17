"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import useSWR from "swr"
import { getSafeInternalHref } from "@/lib/safe-internal-href"
import { Award, Bell, Building2, CheckCheck, MessageSquare, X } from "lucide-react"

type NotificationItem = {
  _id: string
  type: string
  title: string
  description: string
  href: string
  created_at: string
  read_at: string | null
}

type NotificationResponse = {
  notifications: NotificationItem[]
  unreadCount: number
}

const fetcher = async (url: string): Promise<NotificationResponse> => {
  const response = await fetch(url, { credentials: "include", cache: "no-store" })
  if (!response.ok) throw new Error("Unable to load notifications")
  return response.json()
}

function getNotificationIcon(type: string) {
  if (type.includes("listing") || type.includes("property")) return Building2
  if (type.includes("message") || type.includes("enquiry")) return MessageSquare
  if (type.includes("reward")) return Award
  return Bell
}

function formatTimestamp(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "Recently" : `${date.toISOString().slice(0, 16).replace("T", " ")} UTC`
}

export default function MedianNotificationCenter() {
  const rootRef = useRef<HTMLDivElement | null>(null)
  const [open, setOpen] = useState(false)
  const [authenticated, setAuthenticated] = useState<boolean | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    fetch("/api/auth/me", { credentials: "include", cache: "no-store", signal: controller.signal })
      .then((response) => response.json())
      .then((data) => setAuthenticated(Boolean(data?.user)))
      .catch(() => setAuthenticated(false))
    return () => controller.abort()
  }, [])

  useEffect(() => {
    if (!open) return
    const dismissOutside = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const dismissEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false)
    }
    document.addEventListener("pointerdown", dismissOutside)
    document.addEventListener("keydown", dismissEscape)
    return () => {
      document.removeEventListener("pointerdown", dismissOutside)
      document.removeEventListener("keydown", dismissEscape)
    }
  }, [open])

  const { data, error, isLoading, mutate } = useSWR<NotificationResponse>(
    authenticated ? "/api/notifications?limit=20" : null,
    fetcher,
    { refreshInterval: 60_000, revalidateOnFocus: true },
  )

  const unreadCount = data?.unreadCount ?? 0
  const notifications = data?.notifications ?? []

  const markRead = async (id: string) => {
    const response = await fetch(`/api/notifications/${encodeURIComponent(id)}`, {
      method: "PATCH",
      credentials: "include",
    })
    if (response.ok) await mutate()
  }

  const markAllRead = async () => {
    const response = await fetch("/api/notifications", {
      method: "PATCH",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markAllRead: true }),
    })
    if (response.ok) await mutate()
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"}
        aria-expanded={open}
        aria-controls="median-notification-panel"
        onClick={() => setOpen((value) => !value)}
        className="relative flex size-11 shrink-0 items-center justify-center rounded-full border border-[#e8eee8] bg-white text-[#26352b] shadow-[0_3px_12px_rgba(20,40,25,0.07)] transition-colors hover:bg-[#f7faf6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:scale-95"
      >
        <Bell className="size-[18px]" strokeWidth={1.9} aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute right-0.5 top-0.5 size-3 rounded-full border-2 border-white bg-[#e11d2e]" aria-hidden="true" />
        )}
      </button>

      {open && (
        <section
          id="median-notification-panel"
          aria-label="Notifications"
          className="fixed right-3 z-[60] flex max-h-[70dvh] w-[22rem] flex-col overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-xl sm:right-6"
          style={{ top: "calc(52px + env(safe-area-inset-top, 0px) + 8px)", right: "max(12px, env(safe-area-inset-right, 0px))", maxWidth: "calc(100vw - 1.5rem)", maxHeight: "min(70dvh, 34rem)" }}
        >
          <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
            <div className="min-w-0">
              <h2 className="text-base font-bold">Notifications</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {unreadCount > 0 ? `${unreadCount} unread` : "Your latest updates"}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={markAllRead}
                disabled={!authenticated || unreadCount === 0}
                className="flex min-h-10 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-primary hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <CheckCheck className="size-4" aria-hidden="true" />
                Mark all read
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close notifications"
                className="flex size-10 items-center justify-center rounded-full text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain">
            {authenticated === null || isLoading ? (
              <div className="flex flex-col gap-3 p-4" aria-label="Loading notifications" aria-busy="true">
                {[0, 1, 2].map((item) => (
                  <div key={item} className="flex gap-3">
                    <span className="size-9 shrink-0 animate-pulse rounded-full bg-muted" />
                    <span className="flex flex-1 flex-col gap-2 py-1">
                      <span className="h-3 w-2/3 animate-pulse rounded bg-muted" />
                      <span className="h-3 w-full animate-pulse rounded bg-muted" />
                    </span>
                  </div>
                ))}
              </div>
            ) : !authenticated ? (
              <div className="px-5 py-8 text-center">
                <Bell className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
                <p className="mt-3 text-sm font-semibold">Sign in to see notifications</p>
                <Link href="/auth/login" onClick={() => setOpen(false)} className="mt-3 inline-flex min-h-10 items-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground">
                  Sign in
                </Link>
              </div>
            ) : error ? (
              <p role="alert" className="px-5 py-8 text-center text-sm text-muted-foreground">Notifications could not be loaded. Try again shortly.</p>
            ) : notifications.length === 0 ? (
              <div className="px-5 py-8 text-center">
                <Bell className="mx-auto size-8 text-muted-foreground" aria-hidden="true" />
                <p className="mt-3 text-sm font-semibold">You&apos;re all caught up</p>
                <p className="mt-1 text-xs text-muted-foreground">New property and account updates will appear here.</p>
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {notifications.map((item) => {
                  const Icon = getNotificationIcon(item.type)
                  const href = getSafeInternalHref(item.href)
                  const unread = !item.read_at
                  return (
                    <li key={item._id} className={`flex items-stretch ${unread ? "bg-primary/[0.04]" : ""}`}>
                      <Link
                        href={href}
                        onClick={() => {
                          setOpen(false)
                          if (unread) void markRead(item._id)
                        }}
                        className="flex min-h-[76px] min-w-0 flex-1 items-start gap-3 px-4 py-3 transition-colors hover:bg-muted/60"
                      >
                        <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                          <Icon className="size-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-start justify-between gap-2">
                            <span className="text-sm font-semibold leading-snug">{item.title}</span>
                            {unread && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
                          </span>
                          <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{item.description}</span>
                          <time dateTime={item.created_at} className="mt-1.5 block text-[11px] text-muted-foreground">{formatTimestamp(item.created_at)}</time>
                        </span>
                      </Link>
                      {unread && (
                        <button
                          type="button"
                          onClick={() => void markRead(item._id)}
                          aria-label={`Mark ${item.title} as read`}
                          className="flex min-h-11 min-w-11 shrink-0 items-center justify-center self-center rounded-full text-primary hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <CheckCheck className="size-4" aria-hidden="true" />
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </section>
      )}
    </div>
  )
}
