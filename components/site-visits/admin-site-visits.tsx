"use client"

import { useState } from "react"
import Link from "next/link"
import useSWR from "swr"
import { CalendarClock, Check, Phone, User, X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

function formatVisitTime(value: string) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(
    new Date(value),
  )
}

type VisitStatus = "pending_review" | "requested" | "confirmed" | "rescheduled" | "cancelled" | "completed" | "rejected"

interface AdminVisit {
  id: string
  property_name: string
  property_slug?: string
  buyer_name: string
  buyer_phone?: string
  associate_id?: string
  associate_name?: string
  associate_phone?: string
  note?: string
  scheduled_at: string
  created_at: string
  status: VisitStatus
  rejection_reason?: string
}

interface VisitsResponse {
  visits: AdminVisit[]
  counts: Partial<Record<VisitStatus, number>>
}

const TABS: Array<{ value: VisitStatus | "all"; label: string }> = [
  { value: "pending_review", label: "Needs review" },
  { value: "requested", label: "With associate" },
  { value: "confirmed", label: "Confirmed" },
  { value: "rescheduled", label: "Rescheduled" },
  { value: "completed", label: "Completed" },
  { value: "rejected", label: "Declined" },
  { value: "cancelled", label: "Cancelled" },
  { value: "all", label: "All" },
]

const STATUS_LABEL: Record<VisitStatus, string> = {
  pending_review: "Needs review",
  requested: "With associate",
  confirmed: "Confirmed",
  rescheduled: "New time proposed",
  cancelled: "Cancelled",
  completed: "Completed",
  rejected: "Declined",
}

const STATUS_VARIANT: Record<VisitStatus, "default" | "secondary" | "outline" | "destructive"> = {
  pending_review: "default",
  requested: "secondary",
  confirmed: "secondary",
  rescheduled: "outline",
  cancelled: "destructive",
  completed: "secondary",
  rejected: "destructive",
}

const fetcher = async (url: string): Promise<VisitsResponse> => {
  const response = await fetch(url, { cache: "no-store" })
  if (!response.ok) {
    const data = await response.json().catch(() => ({}))
    throw new Error(data.error || "Failed to load visits")
  }
  return response.json()
}

export default function AdminSiteVisits() {
  const [tab, setTab] = useState<VisitStatus | "all">("pending_review")
  const [busyId, setBusyId] = useState<string | null>(null)
  const [decliningId, setDecliningId] = useState<string | null>(null)
  const [reason, setReason] = useState("")
  const [actionError, setActionError] = useState<string | null>(null)

  const query = tab === "all" ? "" : `?status=${tab}`
  const { data, error, isLoading, mutate } = useSWR(`/api/admin/site-visits${query}`, fetcher)

  async function decide(id: string, action: "approve" | "reject") {
    setBusyId(id)
    setActionError(null)
    try {
      const response = await fetch(`/api/admin/site-visits/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reason: action === "reject" ? reason : undefined }),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok) {
        setActionError(result.error || "Could not update this request.")
      } else {
        setDecliningId(null)
        setReason("")
      }
      await mutate()
    } catch {
      setActionError("Could not update this request. Check your connection and try again.")
    } finally {
      setBusyId(null)
    }
  }

  const visits = data?.visits ?? []
  const counts = data?.counts ?? {}
  const total = Object.values(counts).reduce((sum, value) => sum + (value ?? 0), 0)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter site visits by status">
        {TABS.map((item) => {
          const count = item.value === "all" ? total : (counts[item.value] ?? 0)
          const selected = tab === item.value
          return (
            <Button
              key={item.value}
              role="tab"
              aria-selected={selected}
              size="sm"
              variant={selected ? "default" : "outline"}
              onClick={() => setTab(item.value)}
            >
              {item.label}
              <span className="ml-1.5 text-xs opacity-80">{count}</span>
            </Button>
          )
        })}
      </div>

      {actionError && (
        <p role="alert" className="text-sm text-destructive">
          {actionError}
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error.message}
        </p>
      )}
      {isLoading && <p className="text-sm text-muted-foreground">Loading visit requests...</p>}
      {!isLoading && !error && visits.length === 0 && (
        <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
          {tab === "pending_review" ? "No requests are waiting for review." : "No visit requests in this view."}
        </p>
      )}

      <div className="grid gap-3">
        {visits.map((visit) => {
          const busy = busyId === visit.id
          const declining = decliningId === visit.id
          return (
            <Card key={visit.id}>
              <CardContent className="space-y-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    {visit.property_slug ? (
                      <Link href={`/properties/${visit.property_slug}`} className="font-medium text-balance hover:underline">
                        {visit.property_name}
                      </Link>
                    ) : (
                      <p className="font-medium text-balance">{visit.property_name}</p>
                    )}
                    <p className="text-xs text-muted-foreground">Requested {formatVisitTime(visit.created_at)} IST</p>
                  </div>
                  <Badge variant={STATUS_VARIANT[visit.status]}>{STATUS_LABEL[visit.status]}</Badge>
                </div>

                <div className="grid gap-2 text-sm sm:grid-cols-2">
                  <div className="space-y-1">
                    <p className="flex items-center gap-1.5">
                      <CalendarClock className="h-4 w-4" aria-hidden="true" />
                      {formatVisitTime(visit.scheduled_at)} IST
                    </p>
                    <p className="flex items-center gap-1.5">
                      <User className="h-4 w-4" aria-hidden="true" />
                      Buyer: {visit.buyer_name}
                    </p>
                    {visit.buyer_phone && (
                      <a href={`tel:${visit.buyer_phone}`} className="flex items-center gap-1.5 hover:underline">
                        <Phone className="h-4 w-4" aria-hidden="true" />
                        {visit.buyer_phone}
                      </a>
                    )}
                  </div>
                  <div className="space-y-1">
                    <p className="flex items-center gap-1.5">
                      <User className="h-4 w-4" aria-hidden="true" />
                      Associate: {visit.associate_name ?? (visit.associate_id ? "Unknown" : "None assigned")}
                    </p>
                    {visit.associate_phone && (
                      <a href={`tel:${visit.associate_phone}`} className="flex items-center gap-1.5 hover:underline">
                        <Phone className="h-4 w-4" aria-hidden="true" />
                        {visit.associate_phone}
                      </a>
                    )}
                  </div>
                </div>

                {visit.note && <p className="text-sm text-muted-foreground">Buyer note: {visit.note}</p>}
                {visit.status === "rejected" && visit.rejection_reason && (
                  <p className="text-sm text-muted-foreground">Reason given: {visit.rejection_reason}</p>
                )}
                {visit.status === "pending_review" && !visit.associate_id && (
                  <p className="text-sm text-muted-foreground">
                    This property has no associate, so approving it will not notify anyone. Follow up with the buyer
                    directly.
                  </p>
                )}

                {visit.status === "pending_review" && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" disabled={busy} onClick={() => decide(visit.id, "approve")}>
                        <Check className="h-4 w-4" aria-hidden="true" />
                        Approve and send to associate
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() => {
                          setDecliningId(declining ? null : visit.id)
                          setReason("")
                        }}
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                        Decline
                      </Button>
                    </div>
                    {declining && (
                      <div className="space-y-2 rounded-lg border p-3">
                        <Label htmlFor={`reason-${visit.id}`}>Reason shown to the buyer (optional)</Label>
                        <Textarea
                          id={`reason-${visit.id}`}
                          value={reason}
                          maxLength={300}
                          rows={2}
                          onChange={(event) => setReason(event.target.value)}
                        />
                        <Button size="sm" variant="destructive" disabled={busy} onClick={() => decide(visit.id, "reject")}>
                          Confirm decline
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
