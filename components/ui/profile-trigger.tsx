"use client"

import * as React from "react"
import { ChevronDown, UserRound } from "lucide-react"
import { cn } from "@/lib/utils"

interface ProfileTriggerProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "name"> {
  /** Name used to derive the initials. When empty, a generic user icon is shown. */
  name?: string | null
  /** Optional profile picture URL. Falls back to initials if missing or broken. */
  src?: string | null
}

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase()
}

/**
 * Compact outlined pill (avatar + chevron) used as the profile menu trigger in
 * both the public app header and every dashboard header. It forwards its ref and
 * props so it can be used with Radix `DropdownMenuTrigger asChild`.
 */
export const ProfileTrigger = React.forwardRef<HTMLButtonElement, ProfileTriggerProps>(
  function ProfileTrigger({ name, src, className, ...props }, ref) {
    const [imageFailed, setImageFailed] = React.useState(false)
    const initials = name?.trim() ? getInitials(name) : ""

    React.useEffect(() => {
      setImageFailed(false)
    }, [src])

    return (
      <button
        ref={ref}
        type="button"
        className={cn(
          "flex h-10 min-w-[66px] shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#e8eee8] bg-white px-1.5 text-foreground shadow-[0_3px_12px_rgba(20,40,25,0.07)] transition-colors hover:bg-[#f7faf6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          className,
        )}
        {...props}
      >
        <span className="relative flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-[11px] font-bold text-primary">
          {src && !imageFailed ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={src}
              alt=""
              width={28}
              height={28}
              onError={() => setImageFailed(true)}
              className="size-full object-cover"
            />
          ) : initials ? (
            initials
          ) : (
            <UserRound className="size-4" aria-hidden="true" />
          )}
        </span>
        <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>
    )
  },
)
