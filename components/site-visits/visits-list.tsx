"use client"

import { useState } from "react"
import useSWR from "swr"
import { CalendarClock, Phone } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

type Role = "buyer" | "associate"
type VisitStatus = "pending_review" | "requested" | "confirmed" | "rescheduled" | "cancelled" | "completed" | "rejected"

interface VisitItem {
  id: string
  property_name: string
  buyer_name: string
  buyer_phone?: string
  note?: string
  scheduled_at: string
  status: VisitStatus
  active: boolean
  proposed_by?: Role
  rejection_reason?: string
}

const SLOTS = ["10:00", "11:00", "12:00", "13:00", "15:00", "16:00", "17:00"]

const STATUS_LABEL: Record<VisitStatus, string> = {
  pending_review: "Under review",
  requested: "Sent to associate",
  confirmed: "Confirmed",
  rescheduled: "New time proposed",
  cancelled: "Cancelled",
  completed: "Completed",
  rejected: "Declined",
}

const STATUS_VARIANT: Record<VisitStatus, "default" | "secondary" | "outline" | "destructive"> = {
  pending_review: "outline",
  requested: "secondary",
  confirmed: "default",
  rescheduled: "outline",
  cancelled: "destructive",
  completed: "secondary",
  rejected: "destructive",
}

const fetcher = async (url: string): Promise<VisitItem[]> => {
  const response = await fetch(url, { cache: "no-store" })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || "Could not load visits")
  return data.visits ?? []
}

function formatVisitTime(value: string) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(
    new Date(value),
  )
}

function istDateString(offsetDays: number) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(Date.now() + offsetDays * 86_400_000))
}

interface VisitsListProps {
  role: Role
}

export default function VisitsList({ role }: VisitsListProps) {
  const endpoint = role === "buyer" ? "/api/buyer/site-visits" : "/api/associate/site-visits"
  const { data: visits, error, isLoading, mutate } = useSWR(endpoint, fetcher)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [message, setMessage] = useState("")
  const [proposingId, setProposingId] = useState<string | null>(null)
  const [proposeDate, setProposeDate] = useState("")
  const [proposeSlot, setProposeSlot] = useState(SLOTS[0])

  async function runAction(visitId: string, body: Record<string, string>) {
    setBusyId(visitId)
    setMessage("")
    try {
      const response = await fetch(`/api/site-visits/${visitId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) {
        setMessage(data.error || "Could not update the visit.")
        return
      }
      setProposingId(null)
      await mutate()
    } catch {
      setMessage("Network error. Please try again.")
    } finally {
      setBusyId(null)
    }
  }

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading visits...</p>
  if (error) return <p className="text-sm text-destructive">{error.message}</p>
  if (!visits || visits.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          {role === "buyer"
            ? "You have not requested any site visits yet. Use Book Visit on a property page to start."
            : "No site visit requests for your listings yet."}
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-3">
      {message && (
        <p className="text-sm text-destructive" role="alert">
          {message}
        </p>
      )}
      {visits.map((visit) => {
        const busy = busyId === visit.id
        const isPast = new Date(visit.scheduled_at).getTime() <= Date.now()
        const buyerCanAccept = role === "buyer" && visit.status === "rescheduled"
        return (
          <Card key={visit.id}>
            <CardContent className="space-y-3 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium text-balance">{visit.property_name}</p>
                  {role === "associate" && <p className="text-sm text-muted-foreground">{visit.buyer_name}</p>}
                </div>
                <Badge variant={STATUS_VARIANT[visit.status]}>{STATUS_LABEL[visit.status]}</Badge>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                <span className="flex items-center gap-1.5">
                  <CalendarClock className="h-4 w-4" aria-hidden="true" />
                  {formatVisitTime(visit.scheduled_at)} IST
                </span>
                {role === "associate" && visit.buyer_phone && (
                  <a href={`tel:${visit.buyer_phone}`} className="flex items-center gap-1.5 hover:underline">
                    <Phone className="h-4 w-4" aria-hidden="true" />
                    {visit.buyer_phone}
                  </a>
                )}
              </div>

              {visit.note && <p className="text-sm text-muted-foreground">{visit.note}</p>}
              {buyerCanAccept && (
                <p className="text-sm">The associate proposed a new time. Accept it to confirm the visit.</p>
              )}
              {role === "buyer" && visit.status === "pending_review" && (
                <p className="text-sm text-muted-foreground">
                  Our team is reviewing your request. It will be sent to the associate once approved.
                </p>
              )}
              {role === "buyer" && visit.status === "rejected" && (
                <p className="text-sm text-muted-foreground">
                  This request could not be accepted.
                  {visit.rejection_reason ? ` Reason: ${visit.rejection_reason}` : ""}
                </p>
              )}

              {visit.active && (
                <div className="flex flex-wrap gap-2">
                  {buyerCanAccept && (
                    <Button size="sm" disabled={busy} onClick={() => runAction(visit.id, { action: "accept" })}>
                      Accept new time
                    </Button>
                  )}
                  {role === "associate" && visit.status === "requested" && (
                    <Button size="sm" disabled={busy} onClick={() => runAction(visit.id, { action: "confirm" })}>
                      Confirm
                    </Button>
                  )}
                  {role === "associate" && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => setProposingId(proposingId === visit.id ? null : visit.id)}
                    >
                      Propose another time
                    </Button>
                  )}
                  {role === "associate" && visit.status === "confirmed" && isPast && (
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={busy}
                      onClick={() => runAction(visit.id, { action: "complete" })}
                    >
                      Mark completed
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => runAction(visit.id, { action: "cancel" })}
                  >
                    Cancel visit
                  </Button>
                </div>
              )}

              {proposingId === visit.id && (
                <form
                  className="flex flex-wrap items-end gap-3 rounded-md border border-border p-3"
                  onSubmit={(event) => {
                    event.preventDefault()
                    if (!proposeDate) return
                    runAction(visit.id, { action: "propose", date: proposeDate, slot: proposeSlot })
                  }}
                >
                  <div className="space-y-1">
                    <Label htmlFor={`propose-date-${visit.id}`}>Date</Label>
                    <Input
                      id={`propose-date-${visit.id}`}
                      type="date"
                      min={istDateString(0)}
                      max={istDateString(30)}
                      value={proposeDate}
                      onChange={(event) => setProposeDate(event.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`propose-slot-${visit.id}`}>Time</Label>
                    <select
                      id={`propose-slot-${visit.id}`}
                      value={proposeSlot}
                      onChange={(event) => setProposeSlot(event.target.value)}
                      className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                    >
                      {SLOTS.map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Button type="submit" size="sm" disabled={busy || !proposeDate}>
                    Send proposal
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        )
      })}
    </div>
  )
}
