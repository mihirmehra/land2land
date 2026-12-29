"use client"

import { useState } from "react"
import { Loader2, ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import {
  effectiveVerificationLevel,
  VERIFICATION_COPY,
  VERIFICATION_LEVELS,
  type VerificationLevel,
} from "@/lib/land-records"

export default function ListingVerificationPanel({ property }: { property: any }) {
  const current = effectiveVerificationLevel({ documents: property.documents, verification: property.verification })
  const [level, setLevel] = useState<VerificationLevel>(current)
  const [applied, setApplied] = useState<VerificationLevel>(current)
  const [note, setNote] = useState("")
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null)

  const needsNote = level === "additional_checks_completed"
  const unchanged = level === applied && !note.trim()

  const save = async () => {
    setSaving(true)
    setMessage(null)
    try {
      const res = await fetch(`/api/admin/properties/${property._id}/verification`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ level, note: note.trim() || undefined }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || "Could not update verification.")
      setApplied(data.level)
      setNote("")
      setMessage({ kind: "ok", text: `Verification set to "${VERIFICATION_COPY[data.level as VerificationLevel].label}".` })
    } catch (error) {
      setMessage({ kind: "error", text: error instanceof Error ? error.message : "Something went wrong." })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mt-3 rounded-md border border-border bg-muted/30 p-3">
      <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
        <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
        Verification badge (shown to buyers)
      </p>
      <label htmlFor={`verification-${property._id}`} className="sr-only">
        Verification level
      </label>
      <select
        id={`verification-${property._id}`}
        value={level}
        onChange={(event) => setLevel(event.target.value as VerificationLevel)}
        className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm text-foreground"
      >
        {VERIFICATION_LEVELS.map((value) => (
          <option key={value} value={value}>
            {VERIFICATION_COPY[value].label}
          </option>
        ))}
      </select>
      <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{VERIFICATION_COPY[level].checked}</p>
      <Textarea
        value={note}
        onChange={(event) => setNote(event.target.value)}
        rows={2}
        maxLength={500}
        aria-label="Verification note"
        placeholder={
          needsNote
            ? "Required: describe the extra checks you completed (at least 10 characters)."
            : "Optional note for the audit log."
        }
        className="mt-2 text-sm"
      />
      {message && (
        <p role="status" className={`mt-2 text-xs ${message.kind === "ok" ? "text-foreground" : "text-destructive"}`}>
          {message.text}
        </p>
      )}
      <Button size="sm" className="mt-2" onClick={save} disabled={saving || unchanged}>
        {saving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" />}
        Save verification
      </Button>
    </div>
  )
}
