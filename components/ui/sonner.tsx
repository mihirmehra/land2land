'use client'

import { useTheme } from 'next-themes'
import { Toaster as Sonner, ToasterProps } from 'sonner'

/*
 * The single toast viewport for the whole app (mounted once in app/layout.tsx).
 * Top-anchored so it never covers the bottom navigation, the floating action
 * controls or the Android/iOS system navigation area. The offset sits below the
 * header and uses --app-safe-top, the app's single top-inset variable.
 */
const TOP_OFFSET = 'calc(var(--app-safe-top, 0px) + 4rem)'

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = 'system' } = useTheme()

  return (
    <Sonner
      theme={theme as ToasterProps['theme']}
      position="top-center"
      closeButton
      visibleToasts={3}
      offset={{ top: TOP_OFFSET, left: 16, right: 16 }}
      mobileOffset={{ top: TOP_OFFSET, left: 12, right: 12 }}
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            'group toast !rounded-2xl !border !border-border !bg-popover !text-popover-foreground !shadow-lg !p-3.5 !gap-3 !text-sm',
          title: '!font-semibold !leading-snug',
          description: '!text-muted-foreground !leading-snug',
          closeButton: '!border-border !bg-popover !text-muted-foreground',
          success: '[&_[data-icon]]:!text-primary',
          error: '[&_[data-icon]]:!text-destructive',
          warning: '[&_[data-icon]]:!text-amber-600',
          info: '[&_[data-icon]]:!text-primary',
        },
      }}
      style={
        {
          '--normal-bg': 'var(--popover)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--border)',
          '--width': 'min(380px, calc(100vw - 24px))',
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster }
