"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { GitCompareArrows } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useCompare } from "@/hooks/use-compare"
import { buildCompareUrl, MAX_COMPARE } from "@/lib/property-compare"

export default function CompareTray() {
  const { ids, clear } = useCompare()
  const pathname = usePathname()

  if (ids.length === 0 || pathname.startsWith("/compare") || pathname.startsWith("/admin")) return null

  return (
    <div
      role="region"
      aria-label="Property comparison"
      className="fixed inset-x-3 bottom-20 z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 shadow-lg md:bottom-4"
    >
      <p className="flex items-center gap-2 text-sm text-foreground" aria-live="polite">
        <GitCompareArrows className="h-4 w-4 text-primary" aria-hidden="true" />
        <span>
          {ids.length} of {MAX_COMPARE} selected
        </span>
      </p>
      <div className="flex items-center gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={clear}>
          Clear
        </Button>
        <Button asChild size="sm" disabled={ids.length < 2}>
          <Link href={buildCompareUrl(ids)} aria-disabled={ids.length < 2}>
            {ids.length < 2 ? "Add one more" : "Compare"}
          </Link>
        </Button>
      </div>
    </div>
  )
}
