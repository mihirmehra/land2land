"use client"

import { useEffect, useState, type FormEvent } from "react"
import useSWR from "swr"
import { Save, Smartphone } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  DEFAULT_PLATFORM_CONFIG,
  MAX_RELEASE_NOTES_LENGTH,
  evaluateUpdate,
  type AppUpdateConfig,
  type PlatformUpdateConfig,
  type UpdatePlatform,
} from "@/lib/app-version"

const ENDPOINT = "/api/admin/app-updates"

const PLATFORMS: { key: UpdatePlatform; label: string; storeName: string; storePlaceholder: string }[] = [
  { key: "android", label: "Android", storeName: "Google Play Store", storePlaceholder: "https://play.google.com/store/apps/details?id=..." },
  { key: "ios", label: "iOS", storeName: "Apple App Store", storePlaceholder: "https://apps.apple.com/app/..." },
]

const fetcher = async (url: string): Promise<AppUpdateConfig> => {
  const response = await fetch(url, { cache: "no-store" })
  if (!response.ok) throw new Error("Unable to load app update settings.")
  return response.json()
}

function PreviewDialog({ label, mandatory, notes }: { label: string; mandatory: boolean; notes: string }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm">{mandatory ? "Preview required update" : "Preview optional update"}</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader className="text-center sm:text-center">
          <DialogTitle className="text-balance">{mandatory ? "Update Required" : "A New Version of Land2Land Is Available"}</DialogTitle>
          <DialogDescription className="text-pretty leading-relaxed">
            {mandatory
              ? "Your current version of Land2Land is outdated. Please update the application to the latest version to continue using Land2Land."
              : "We've improved Land2Land to give you a better experience. Update now to enjoy the latest improvements and features."}
          </DialogDescription>
        </DialogHeader>
        {notes.trim() && (
          <div className="rounded-lg border border-border bg-muted/40 p-3 text-sm leading-relaxed">
            <p className="mb-1 font-medium">What&apos;s new</p>
            <p className="whitespace-pre-line text-muted-foreground">{notes}</p>
          </div>
        )}
        <DialogFooter className="flex-col gap-2 sm:flex-col">
          <Button type="button" size="lg" className="w-full" disabled>Update Now</Button>
          {!mandatory && <Button type="button" size="lg" variant="ghost" className="w-full" disabled>Remind Me Later</Button>}
        </DialogFooter>
        <p className="text-center text-xs text-muted-foreground">{label} preview. Buttons are disabled here.</p>
      </DialogContent>
    </Dialog>
  )
}

function PlatformCard({
  platform,
  value,
  onChange,
}: {
  platform: (typeof PLATFORMS)[number]
  value: PlatformUpdateConfig
  onChange: (next: PlatformUpdateConfig) => void
}) {
  const id = platform.key
  const set = <K extends keyof PlatformUpdateConfig>(key: K, next: PlatformUpdateConfig[K]) => onChange({ ...value, [key]: next })
  const sampleOld = value.minimum_version || value.latest_version
  const willBeMandatory = Boolean(value.minimum_version) && evaluateUpdate(platform.key, "0.0.1", { ...value, enabled: true, store_url: value.store_url || DEFAULT_PLATFORM_CONFIG.android.store_url }) !== "none"

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Smartphone />{platform.label}</CardTitle>
        <CardDescription>Applies only to the {platform.label} app installed from the {platform.storeName}.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        <div className="flex items-start gap-3 rounded-lg border border-border p-4">
          <Checkbox id={`${id}-enabled`} checked={value.enabled} onCheckedChange={(checked) => set("enabled", checked === true)} />
          <div className="flex flex-col gap-1">
            <Label htmlFor={`${id}-enabled`}>Show update notifications</Label>
            <p className="text-sm leading-relaxed text-muted-foreground">When off, {platform.label} app users never see an update dialog.</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${id}-latest`}>Latest version</Label>
            <Input id={`${id}-latest`} inputMode="decimal" placeholder="1.4.0" value={value.latest_version} onChange={(event) => set("latest_version", event.target.value)} />
            <p className="text-sm text-muted-foreground">Older installs see an optional update.</p>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${id}-minimum`}>Minimum supported version</Label>
            <Input id={`${id}-minimum`} inputMode="decimal" placeholder="1.2.0" value={value.minimum_version} onChange={(event) => set("minimum_version", event.target.value)} />
            <p className="text-sm text-muted-foreground">Installs below this must update before using the app.</p>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-store`}>{platform.storeName} URL</Label>
          <Input id={`${id}-store`} type="url" placeholder={platform.storePlaceholder} value={value.store_url} onChange={(event) => set("store_url", event.target.value)} />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-notes`}>Release notes (optional)</Label>
          <Textarea id={`${id}-notes`} rows={3} maxLength={MAX_RELEASE_NOTES_LENGTH} value={value.release_notes} onChange={(event) => set("release_notes", event.target.value)} />
          <p className="text-sm text-muted-foreground">{value.release_notes.length}/{MAX_RELEASE_NOTES_LENGTH}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
          <PreviewDialog label={platform.label} mandatory={false} notes={value.release_notes} />
          <PreviewDialog label={platform.label} mandatory notes={value.release_notes} />
          {sampleOld && willBeMandatory && (
            <p className="text-sm text-muted-foreground">Every older install will be required to update.</p>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

export default function AppUpdatesPage() {
  const { data, error, mutate } = useSWR<AppUpdateConfig>(ENDPOINT, fetcher)
  const [form, setForm] = useState<AppUpdateConfig>(DEFAULT_PLATFORM_CONFIG)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null)

  useEffect(() => {
    if (data) setForm(data)
  }, [data])

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setMessage(null)
    try {
      const response = await fetch(ENDPOINT, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Unable to save settings.")
      await mutate(result, false)
      setMessage({ type: "ok", text: "App update settings saved. Installed apps pick this up the next time they check." })
    } catch (saveError) {
      setMessage({ type: "error", text: saveError instanceof Error ? saveError.message : "Unable to save settings." })
    } finally {
      setSaving(false)
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 p-4 md:p-8">
      <header>
        <h1 className="text-balance text-2xl font-semibold">App updates</h1>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          Control the in-app update dialog shown inside the Land2Land Android and iOS apps. Website visitors never see it. To force an update, set the minimum supported version to the release everyone must install.
        </p>
      </header>

      {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{error.message}</p>}
      {message && (
        <p role={message.type === "error" ? "alert" : "status"} className={message.type === "error" ? "rounded-md border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive" : "rounded-md border border-border bg-muted/40 px-4 py-3 text-sm"}>
          {message.text}
        </p>
      )}

      <form onSubmit={save} className="flex flex-col gap-6">
        {PLATFORMS.map((platform) => (
          <PlatformCard key={platform.key} platform={platform} value={form[platform.key]} onChange={(next) => setForm((current) => ({ ...current, [platform.key]: next }))} />
        ))}
        <div className="flex justify-end">
          <Button type="submit" disabled={saving || !data}><Save data-icon="inline-start" />{saving ? "Saving…" : "Save settings"}</Button>
        </div>
      </form>
    </main>
  )
}
