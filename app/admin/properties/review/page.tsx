"use client"

import { useEffect, useState, useCallback } from "react"
import { ClipboardCheck, Clock, CheckCircle2, XCircle, Loader2 } from "lucide-react"
import PropertyReviewCard from "@/components/admin/property-review-card"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

const MAX_BULK = 50

type Tab = "pending" | "approved" | "rejected"

export default function AdminReviewQueuePage() {
  const [tab, setTab] = useState<Tab>("pending")
  const [properties, setProperties] = useState<any[]>([])
  const [counts, setCounts] = useState({ pending: 0, approved: 0, rejected: 0 })
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [bulkAction, setBulkAction] = useState<"approve" | "reject" | null>(null)
  const [reason, setReason] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [failures, setFailures] = useState<{ id: string; message: string }[]>([])

  const load = useCallback(async (status: Tab) => {
    setLoading(true)
    try {
      const res = await fetch(`/api/admin/properties/review?status=${status}`)
      const data = await res.json()
      setProperties(data.properties || [])
      if (data.counts) setCounts(data.counts)
    } catch (error) {
      console.error("[v0] Error loading review queue:", error)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load(tab)
  }, [tab, load])

  const allSelected = properties.length > 0 && properties.slice(0, MAX_BULK).every((p) => selected.has(p._id))
  const nameFor = (id: string) => properties.find((p) => p._id === id)?.property_name || "Listing"

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else if (next.size < MAX_BULK) next.add(id)
      return next
    })

  const submitBulk = async () => {
    if (!bulkAction) return
    setSubmitting(true)
    setFailures([])
    try {
      const res = await fetch("/api/admin/properties/bulk-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: bulkAction, ids: [...selected], notes: reason, confirm: true }),
      })
      const data = await res.json()
      if (!res.ok) {
        setFailures([{ id: "", message: data.error || "Bulk review failed." }])
        return
      }
      const failed = (data.results as { id: string; ok: boolean; message?: string }[]).filter((r) => !r.ok)
      setSelected(new Set(failed.map((r) => r.id)))
      setFailures(failed.map((r) => ({ id: r.id, message: r.message || "Failed." })))
      await load(tab)
      if (failed.length === 0) {
        setBulkAction(null)
        setReason("")
      }
    } catch {
      setFailures([{ id: "", message: "Network error. Try again." }])
    } finally {
      setSubmitting(false)
    }
  }

  const handleReviewed = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      next.delete(id)
      return next
    })
    // Remove from the current list and refresh counts
    setProperties((prev) => prev.filter((p) => p._id !== id))
    load(tab)
  }

  const tabs: { key: Tab; label: string; icon: typeof Clock; count: number }[] = [
    { key: "pending", label: "Pending", icon: Clock, count: counts.pending },
    { key: "approved", label: "Approved", icon: CheckCircle2, count: counts.approved },
    { key: "rejected", label: "Rejected", icon: XCircle, count: counts.rejected },
  ]

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
          <ClipboardCheck className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-foreground">Review Queue</h1>
          <p className="text-sm text-muted-foreground">Verify land submissions and their documents before they go live.</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border">
        {tabs.map((t) => {
          const Icon = t.icon
          const active = tab === t.key
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`-mb-px flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
                active
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
              <span
                className={`rounded-full px-2 py-0.5 text-xs ${
                  active ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                }`}
              >
                {t.count}
              </span>
            </button>
          )
        })}
      </div>

      {/* List */}
      {loading ? (
        <div className="flex items-center justify-center rounded-lg border border-border bg-card py-16">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : properties.length === 0 ? (
        <div className="rounded-lg border border-border bg-card py-16 text-center">
          <ClipboardCheck className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            {tab === "pending"
              ? "No listings are waiting for review. All caught up!"
              : `No ${tab} listings.`}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {tab === "pending" && (
            <div className="sticky top-0 z-10 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card px-4 py-3">
              <label className="flex items-center gap-2 text-sm text-foreground">
                <Checkbox
                  checked={allSelected}
                  onCheckedChange={(checked) =>
                    setSelected(checked ? new Set(properties.slice(0, MAX_BULK).map((p) => p._id)) : new Set())
                  }
                  aria-label="Select all listings on this page"
                />
                {selected.size > 0 ? `${selected.size} selected` : "Select all"}
              </label>
              <div className="ml-auto flex gap-2">
                <Button size="sm" disabled={selected.size === 0} onClick={() => setBulkAction("approve")}>
                  Approve selected
                </Button>
                <Button size="sm" variant="destructive" disabled={selected.size === 0} onClick={() => setBulkAction("reject")}>
                  Reject selected
                </Button>
              </div>
            </div>
          )}
          {properties.map((property) => (
            <div key={property._id} className="flex items-start gap-3">
              {tab === "pending" && (
                <Checkbox
                  className="mt-5"
                  checked={selected.has(property._id)}
                  onCheckedChange={() => toggle(property._id)}
                  aria-label={`Select ${property.property_name || "listing"}`}
                />
              )}
              <div className="min-w-0 flex-1">
                <PropertyReviewCard property={property} onReviewed={handleReviewed} />
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={bulkAction !== null} onOpenChange={(open) => !open && !submitting && setBulkAction(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {bulkAction === "approve" ? "Approve" : "Reject"} {selected.size} listing{selected.size === 1 ? "" : "s"}?
            </DialogTitle>
            <DialogDescription>
              {bulkAction === "approve"
                ? "Each listing uses one approval from its agent's quota. Listings that cannot be approved are reported below."
                : "The reason is sent to each owner. Every change is recorded in the audit log."}
            </DialogDescription>
          </DialogHeader>
          {bulkAction === "reject" && (
            <Textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Reason for rejection"
              maxLength={1000}
              aria-label="Rejection reason"
            />
          )}
          {failures.length > 0 && (
            <ul className="max-h-40 space-y-1 overflow-auto text-sm text-destructive">
              {failures.map((failure) => (
                <li key={failure.id}>
                  {nameFor(failure.id)}: {failure.message}
                </li>
              ))}
            </ul>
          )}
          <DialogFooter>
            <Button variant="outline" disabled={submitting} onClick={() => setBulkAction(null)}>
              Close
            </Button>
            <Button
              variant={bulkAction === "reject" ? "destructive" : "default"}
              disabled={submitting || selected.size === 0 || (bulkAction === "reject" && !reason.trim())}
              onClick={submitBulk}
            >
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
