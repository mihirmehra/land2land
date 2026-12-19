"use client"

import type { ReactNode } from "react"
import { toast } from "sonner"

export type NotifyKind = "success" | "error" | "warning" | "info"

export interface NotifyOptions {
  description?: ReactNode
  /** Stable key. Re-sending the same id updates the visible toast instead of stacking a duplicate. */
  id?: string | number
  duration?: number
}

const DURATIONS: Record<NotifyKind, number> = {
  success: 3500,
  info: 4000,
  warning: 5500,
  error: 6500,
}

function show(kind: NotifyKind, title: ReactNode, options: NotifyOptions = {}) {
  const fallbackId = `${kind}:${typeof title === "string" ? title : ""}:${typeof options.description === "string" ? options.description : ""}`
  return toast[kind](title, {
    id: options.id ?? fallbackId,
    description: options.description,
    duration: options.duration ?? DURATIONS[kind],
  })
}

/**
 * The only way application code should raise transient action feedback.
 * Persistent records (notification centre, push) stay in their own system.
 */
export const notify = {
  success: (title: ReactNode, options?: NotifyOptions) => show("success", title, options),
  error: (title: ReactNode, options?: NotifyOptions) => show("error", title, options),
  warning: (title: ReactNode, options?: NotifyOptions) => show("warning", title, options),
  info: (title: ReactNode, options?: NotifyOptions) => show("info", title, options),
  loading: (title: ReactNode, options?: Pick<NotifyOptions, "description" | "id">) =>
    toast.loading(title, { id: options?.id, description: options?.description }),
  dismiss: (id?: string | number) => toast.dismiss(id),
}
