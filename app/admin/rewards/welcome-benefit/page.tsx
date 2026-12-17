"use client"

import { useEffect, useState, type FormEvent } from "react"
import useSWR from "swr"
import Link from "next/link"
import { ArrowLeft, Gift, Save } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

type Settings = {
  enabled: boolean
  validity_days: number
  require_profile_picture: boolean
}

const fetcher = async (url: string): Promise<Settings> => {
  const response = await fetch(url, { cache: "no-store" })
  if (!response.ok) throw new Error("Unable to load welcome benefit settings.")
  return response.json()
}

export default function WelcomeBenefitSettingsPage() {
  const { data, error, mutate } = useSWR<Settings>("/api/admin/welcome-benefit-settings", fetcher)
  const [form, setForm] = useState<Settings>({ enabled: true, validity_days: 90, require_profile_picture: false })
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState("")

  useEffect(() => {
    if (data) setForm(data)
  }, [data])

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setMessage("")
    try {
      const response = await fetch("/api/admin/welcome-benefit-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Unable to save settings.")
      setMessage("Welcome benefit settings saved. Changes apply to future profile completions.")
      await mutate(result, false)
    } catch (saveError) {
      setMessage(saveError instanceof Error ? saveError.message : "Unable to save settings.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-4 md:p-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Button asChild variant="ghost" size="sm" className="mb-2 -ml-2">
            <Link href="/admin/rewards"><ArrowLeft data-icon="inline-start" />Back to rewards</Link>
          </Button>
          <h1 className="text-balance text-2xl font-semibold">Welcome listing benefit</h1>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Configure the one-time credit award for new associates who complete and verify their profile.</p>
        </div>
      </header>

      {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error.message}</p>}
      {message && <p role="status" className="rounded-md border border-border bg-muted/40 px-4 py-3 text-sm">{message}</p>}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Gift />Benefit rules</CardTitle>
          <CardDescription>Each eligible associate can claim this benefit once after the server verifies their full name, email, and mobile number.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={save} className="flex flex-col gap-5">
            <div className="flex items-start gap-3 rounded-lg border border-border p-4">
              <Checkbox id="welcome-enabled" checked={form.enabled} onCheckedChange={(checked) => setForm((current) => ({ ...current, enabled: checked === true }))} />
              <div className="flex flex-col gap-1">
                <Label htmlFor="welcome-enabled">Enable welcome credits</Label>
                <p className="text-sm leading-relaxed text-muted-foreground">Disabling this prevents future awards; already granted credits remain valid.</p>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label>Welcome award</Label>
                <p className="text-sm leading-relaxed text-muted-foreground">Fixed at 5 listing credits for every eligible associate.</p>
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="welcome-validity">Validity in days</Label>
                <Input id="welcome-validity" type="number" min="1" max="365" step="1" required value={form.validity_days} onChange={(event) => setForm((current) => ({ ...current, validity_days: Number(event.target.value) }))} />
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-lg border border-border p-4">
              <Checkbox id="welcome-picture" checked={form.require_profile_picture} onCheckedChange={(checked) => setForm((current) => ({ ...current, require_profile_picture: checked === true }))} />
              <div className="flex flex-col gap-1">
                <Label htmlFor="welcome-picture">Require a profile picture</Label>
                <p className="text-sm leading-relaxed text-muted-foreground">Optional by default. When enabled, only an eligible saved profile picture completes this condition.</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <p className="max-w-lg text-sm leading-relaxed text-muted-foreground">The profile is checked on the server and the credit lot is issued once, with its own expiry and audit transaction.</p>
              <Button type="submit" disabled={saving || !data}><Save data-icon="inline-start" />{saving ? "Saving…" : "Save settings"}</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </main>
  )
}
