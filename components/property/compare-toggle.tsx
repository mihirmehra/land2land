"use client"

import { GitCompareArrows } from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { useCompare } from "@/hooks/use-compare"
import { MAX_COMPARE } from "@/lib/property-compare"

interface CompareToggleProps {
  propertyId: string
  propertyName?: string
  className?: string
  showLabel?: boolean
  /** Unselected state blends into its container (e.g. a header) instead of using a filled background. */
  ghost?: boolean
}

export default function CompareToggle({
  propertyId,
  propertyName,
  className,
  showLabel = false,
  ghost = false,
}: CompareToggleProps) {
  const { has, add, remove } = useCompare()
  const selected = has(propertyId)
  const label = selected ? "Remove from comparison" : "Add to comparison"

  function handleClick(event: React.MouseEvent) {
    event.preventDefault()
    event.stopPropagation()
    if (selected) {
      remove(propertyId)
      return
    }
    if (!add(propertyId)) {
      toast.error(`You can compare up to ${MAX_COMPARE} properties. Remove one first.`)
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={selected}
      aria-label={propertyName ? `${label}: ${propertyName}` : label}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg p-2 text-xs font-medium transition-colors",
        selected
          ? "bg-primary text-primary-foreground"
          : cn("text-foreground hover:bg-muted", ghost ? "bg-transparent" : "bg-background/90"),
        className,
      )}
    >
      <GitCompareArrows className="h-4 w-4" aria-hidden="true" />
      {showLabel && <span>{selected ? "Comparing" : "Compare"}</span>}
    </button>
  )
}
