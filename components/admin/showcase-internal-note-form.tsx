"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { notify } from "@/lib/notify"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"

export default function ShowcaseInternalNoteForm({ showcaseId }: { showcaseId: string }) {
  const router = useRouter()
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)
  const addNote = async () => {
    const text = note.trim()
    if (!text) return
    const reason = window.prompt("Add an audit reason for this internal note:")?.trim()
    if (!reason) return
    setBusy(true)
    try {
      const response = await fetch("/api/admin/showcases", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "note", showcaseId, note: text, reason }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Could not save internal note")
      setNote("")
      notify.success("Internal note saved")
      router.refresh()
    } catch (error) { notify.error(error instanceof Error ? error.message : "Could not save internal note") }
    finally { setBusy(false) }
  }
  return <div className="mt-3 flex flex-col gap-2"><Textarea aria-label="Internal note" value={note} onChange={(event) => setNote(event.target.value)} maxLength={2000} rows={3} placeholder="Visible only to administrators" /><Button className="self-start" disabled={busy || !note.trim()} onClick={() => void addNote()}>{busy ? "Saving…" : "Add internal note"}</Button></div>
}
