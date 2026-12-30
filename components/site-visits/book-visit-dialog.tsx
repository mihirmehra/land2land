"use client"

import { useState } from "react"
import useSWR from "swr"
import { CalendarClock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

const TIME_ZONE = "Asia/Kolkata"
const MAX_ADVANCE_DAYS = 30

interface SlotOption {
  slot: string
  available: boolean
}

const slotFetcher = async (url: string): Promise<SlotOption[]> => {
  const response = await fetch(url, { cache: "no-store" })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || "Could not load time slots")
  return data.slots ?? []
}

function istDateString(offsetDays: number) {
  const date = new Date(Date.now() + offsetDays * 86_400_000)
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(date)
}

interface BookVisitDialogProps {
  propertyId: string
  propertyName: string
}

export default function BookVisitDialog({ propertyId, propertyName }: BookVisitDialogProps) {
  const [open, setOpen] = useState(false)
  const [date, setDate] = useState("")
  const [slot, setSlot] = useState("")
  const [phone, setPhone] = useState("")
  const [note, setNote] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState(false)

  const { data: slots, error: slotsError, isLoading } = useSWR(
    open && date ? `/api/site-visits/slots?propertyId=${encodeURIComponent(propertyId)}&date=${date}` : null,
    slotFetcher,
    { revalidateOnFocus: false },
  )

  function handleOpenChange(next: boolean) {
    setOpen(next)
    if (!next) {
      setDate("")
      setSlot("")
      setError("")
      setSuccess(false)
    }
  }

  function handleDateChange(value: string) {
    setDate(value)
    setSlot("")
    setError("")
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!date || !slot) {
      setError("Choose a date and a time slot.")
      return
    }
    setSubmitting(true)
    setError("")
    try {
      const response = await fetch("/api/buyer/site-visits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ propertyId, date, slot, phone: phone || undefined, note: note || undefined }),
      })
      const data = await response.json().catch(() => ({}))
      if (response.status === 401) {
        window.location.href = `/auth/login?redirect=${encodeURIComponent(window.location.pathname)}`
        return
      }
      if (!response.ok) {
        setError(data.error || "Could not request the visit.")
        return
      }
      setSuccess(true)
    } catch {
      setError("Network error. Please try again.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          <CalendarClock className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">Book Visit</span>
          <span className="sr-only sm:hidden">Book a site visit</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Book a site visit</DialogTitle>
          <DialogDescription>
            {propertyName}. Times are in Indian Standard Time. Our team reviews every request before it goes to the
            associate.
          </DialogDescription>
        </DialogHeader>

        {success ? (
          <div className="space-y-4" role="status">
            <p className="text-sm">
              Your visit request has been submitted and is being reviewed by our team. Once approved it goes to the
              associate. You can track it, and accept any new time suggested, under My Site Visits.
            </p>
            <div className="flex gap-2">
              <Button asChild>
                <a href="/buyer/site-visits">View my visits</a>
              </Button>
              <Button variant="outline" onClick={() => handleOpenChange(false)}>
                Close
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="visit-date">Preferred date</Label>
              <Input
                id="visit-date"
                type="date"
                value={date}
                min={istDateString(0)}
                max={istDateString(MAX_ADVANCE_DAYS)}
                onChange={(event) => handleDateChange(event.target.value)}
                required
              />
            </div>

            {date && (
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium">Available time slots</legend>
                {isLoading && <p className="text-sm text-muted-foreground">Loading slots...</p>}
                {slotsError && <p className="text-sm text-destructive">{slotsError.message}</p>}
                {slots && slots.every((option) => !option.available) && (
                  <p className="text-sm text-muted-foreground">No slots are free on this date. Try another day.</p>
                )}
                <div className="grid grid-cols-3 gap-2">
                  {slots?.map((option) => (
                    <button
                      key={option.slot}
                      type="button"
                      disabled={!option.available}
                      aria-pressed={slot === option.slot}
                      onClick={() => setSlot(option.slot)}
                      className={cn(
                        "rounded-md border px-2 py-2 text-sm transition-colors",
                        "disabled:cursor-not-allowed disabled:opacity-40 disabled:line-through",
                        slot === option.slot
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border hover:bg-muted",
                      )}
                    >
                      {option.slot}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}

            <div className="space-y-2">
              <Label htmlFor="visit-phone">Phone (optional)</Label>
              <Input
                id="visit-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                maxLength={20}
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="visit-note">Note for the associate (optional)</Label>
              <Textarea
                id="visit-note"
                maxLength={500}
                rows={3}
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            </div>

            {error && (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            )}

            <Button type="submit" className="w-full" disabled={submitting || !slot}>
              {submitting ? "Sending request..." : "Request visit"}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
