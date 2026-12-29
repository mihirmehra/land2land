import { ShieldCheck, ShieldAlert } from "lucide-react"
import { cn } from "@/lib/utils"
import type { PublicVerification } from "@/lib/land-records"

const RANK: Record<PublicVerification["level"], number> = {
  unverified: 0,
  documents_submitted: 1,
  documents_reviewed: 2,
  site_visit_completed: 3,
  additional_checks_completed: 4,
}

export function VerificationBadge({
  verification,
  documentsAvailable,
  className,
}: {
  verification?: PublicVerification | null
  documentsAvailable?: boolean
  className?: string
}) {
  if (!verification) return null
  const rank = RANK[verification.level] ?? 0
  const Icon = rank >= 2 ? ShieldCheck : ShieldAlert
  const checkedOn = verification.checked_at
    ? new Date(verification.checked_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
    : null

  return (
    <section
      aria-label="Listing verification"
      className={cn("rounded-lg border border-border bg-card p-4", className)}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "mt-0.5 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full",
            rank >= 2 ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground",
          )}
        >
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-foreground">{verification.label}</h3>
            {checkedOn && <span className="text-xs text-muted-foreground">Checked {checkedOn}</span>}
          </div>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{verification.checked}</p>
          {verification.note && (
            <p className="mt-2 rounded-md bg-muted px-3 py-2 text-sm text-foreground">{verification.note}</p>
          )}
          {documentsAvailable && (
            <p className="mt-2 text-xs text-muted-foreground">
              Land documents are on file. Ask the associate to share them during your enquiry or site visit.
            </p>
          )}
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{verification.disclaimer}</p>
        </div>
      </div>
    </section>
  )
}
