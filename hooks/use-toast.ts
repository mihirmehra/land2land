'use client'

import type { ReactNode } from 'react'
import { notify } from '@/lib/notify'

interface LegacyToastInput {
  title?: ReactNode
  description?: ReactNode
  variant?: 'default' | 'destructive' | 'warning' | 'info'
  duration?: number
}

/**
 * Compatibility layer: older screens call `toast({ title, description, variant })`.
 * Everything is forwarded to the single Sonner toaster so there is one viewport,
 * one style and one dedupe behaviour across the app.
 */
function toast({ title, description, variant = 'default', duration }: LegacyToastInput) {
  const heading = title ?? description ?? ''
  const options = { description: title ? description : undefined, duration }
  if (variant === 'destructive') return notify.error(heading, options)
  if (variant === 'warning') return notify.warning(heading, options)
  if (variant === 'info') return notify.info(heading, options)
  return notify.success(heading, options)
}

function useToast() {
  return { toast, dismiss: notify.dismiss }
}

export { useToast, toast }
