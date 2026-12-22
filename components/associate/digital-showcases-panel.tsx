"use client"

import { useState } from "react"
import Image from "next/image"
import Link from "next/link"
import useSWR from "swr"
import { Copy, Download, ExternalLink, PanelsTopLeft, QrCode, Sparkles } from "lucide-react"
import { notify } from "@/lib/notify"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"

type Listing = { _id: string; property_name: string; review_status?: string; status?: string; availability_status?: string; is_published?: boolean; published?: boolean; is_active?: boolean; main_thumbnail?: string; address?: string }
type Overview = { credits: { granted: number; used: number; reserved: number; available: number; enabled: boolean }; settings?: { creditCost: number; enabled: boolean; requireApproval: boolean; allowEditPublished: boolean; eligibleStatuses: string[] }; showcases: Array<{ id: string; listingId: string; slug: string; status: string; createdAt: string; titleOverride?: string; descriptionOverride?: string; feedback?: string }> }
const fetcher = async (url: string) => { const response = await fetch(url, { credentials: "include", cache: "no-store" }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not load showcases"); return data as Overview }

export function DigitalShowcasesPanel({ listings }: { listings: Listing[] }) {
  const { data, error, isLoading, mutate } = useSWR<Overview>("/api/associate/showcases", fetcher)
  const [creating, setCreating] = useState<string | null>(null)
  const [presentation, setPresentation] = useState<Record<string, { title: string; description: string }>>({})
  const [saving, setSaving] = useState<string | null>(null)
  const existingListingIds = new Set(data?.showcases.map((record) => record.listingId) || [])
  const eligible = listings.filter((listing) =>
    ["approved", undefined, null].includes(listing.review_status) &&
    (listing.status === undefined || (data?.settings?.eligibleStatuses ?? ["available", "active"]).includes(listing.status)) &&
    ["available", undefined, null].includes(listing.availability_status) && listing.is_published !== false && listing.published !== false && listing.is_active !== false,
  )

  const create = async (listingId: string) => {
    setCreating(listingId)
    try {
      const response = await fetch("/api/associate/showcases", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ listingId }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Could not create showcase")
      notify.success(result.existing ? "Showcase already exists" : result.published ? `Showcase published. ${result.creditsCharged} credits used.` : `Showcase submitted for admin review. ${result.creditsCharged} credits held until approval.`)
      await mutate()
    } catch (error) { notify.error(error instanceof Error ? error.message : "Could not create showcase") }
    finally { setCreating(null) }
  }

  const copyLink = async (slug: string) => {
    try { await navigator.clipboard.writeText(`https://land2land.com/showcase/${slug}`); notify.success("Showcase link copied") }
    catch { notify.error("Could not copy link") }
  }

  const updatePresentation = async (showcase: Overview["showcases"][number], action: "save" | "submit") => {
    setSaving(showcase.id)
    try {
      const edits = presentation[showcase.id] || { title: showcase.titleOverride || "", description: showcase.descriptionOverride || "" }
      const response = await fetch("/api/associate/showcases", { method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(action === "save" ? { showcaseId: showcase.id, titleOverride: edits.title, descriptionOverride: edits.description } : { showcaseId: showcase.id, action: "submit" }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Could not update showcase")
      notify.success(action === "save" ? "Presentation saved" : "Showcase resubmitted for review")
      await mutate()
    } catch (error) { notify.error(error instanceof Error ? error.message : "Could not update showcase") }
    finally { setSaving(null) }
  }

  return (
    <section className="rounded-2xl border border-primary/15 bg-card p-5 shadow-sm md:p-7" aria-labelledby="digital-showcase-heading">
      <div className="flex flex-col justify-between gap-5 md:flex-row md:items-start">
        <div className="max-w-xl">
          <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-primary"><Sparkles className="size-4" />Property presentation</p>
          <h2 id="digital-showcase-heading" className="mt-2 font-sans text-2xl font-semibold text-foreground">Your Digital Property Showcases</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{data?.settings?.requireApproval === false ? "Publish a dedicated property page instantly." : "Submit a dedicated property page for review."} Each showcase costs {data?.settings?.creditCost ?? 100} credits{data?.settings?.requireApproval === false ? "" : ", held until approval"}; public links, QR codes, and brochures unlock once published.</p>
        </div>
        <div className="grid min-w-64 grid-cols-4 divide-x divide-border rounded-xl border border-border bg-background p-3 text-center">
          <div><p className="text-xs text-muted-foreground">Granted</p><p className="mt-1 text-lg font-semibold">{isLoading ? "—" : data?.credits.granted ?? 0}</p></div>
          <div><p className="text-xs text-muted-foreground">Used</p><p className="mt-1 text-lg font-semibold">{isLoading ? "—" : data?.credits.used ?? 0}</p></div>
          <div><p className="text-xs text-muted-foreground">Reserved</p><p className="mt-1 text-lg font-semibold">{isLoading ? "—" : data?.credits.reserved ?? 0}</p></div>
          <div><p className="text-xs text-muted-foreground">Available</p><p className="mt-1 text-lg font-semibold text-primary">{isLoading ? "—" : data?.credits.available ?? 0}</p></div>
        </div>
      </div>

      {error && <p role="alert" className="mt-4 text-sm text-destructive">{error.message}</p>}
      <div className="mt-6 grid gap-4 xl:grid-cols-2">
        {data?.showcases.map((showcase) => {
          const listing = listings.find((item) => item._id === showcase.listingId)
          return (
            <article key={showcase.id} className="flex flex-col gap-4 rounded-xl border border-border bg-background p-4 sm:flex-row sm:items-center">
              {listing?.main_thumbnail ? <Image src={listing.main_thumbnail} alt="" width={104} height={84} className="h-24 w-full rounded-lg object-cover sm:w-28" unoptimized /> : <div className="flex h-24 w-full items-center justify-center rounded-lg bg-primary/5 text-primary sm:w-28"><PanelsTopLeft className="size-7" /></div>}
              <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="truncate font-semibold">{showcase.titleOverride || listing?.property_name || "Your property showcase"}</h3><Badge variant={showcase.status === "published" || showcase.status === "active" ? "default" : "secondary"}>{showcase.status.replaceAll("_", " ")}</Badge></div><p className="mt-1 truncate text-xs text-muted-foreground">land2land.com/showcase/{showcase.slug}</p>{showcase.feedback && <p className="mt-2 rounded-md bg-amber-500/10 p-2 text-sm">Administrator feedback: {showcase.feedback}</p>}
                {showcase.status === "changes_requested" && <div className="mt-3 flex flex-col gap-2"><Input aria-label="Showcase title override" maxLength={120} placeholder={listing?.property_name || "Showcase title"} value={(presentation[showcase.id]?.title ?? showcase.titleOverride) || ""} onChange={(event) => setPresentation((current) => ({ ...current, [showcase.id]: { title: event.target.value, description: current[showcase.id]?.description ?? showcase.descriptionOverride ?? "" } }))} /><Textarea aria-label="Showcase description override" maxLength={3000} rows={3} placeholder="Optional presentation description" value={(presentation[showcase.id]?.description ?? showcase.descriptionOverride) || ""} onChange={(event) => setPresentation((current) => ({ ...current, [showcase.id]: { title: current[showcase.id]?.title ?? showcase.titleOverride ?? "", description: event.target.value } }))} /><div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={saving === showcase.id} onClick={() => updatePresentation(showcase, "save")}>Save presentation</Button><Button size="sm" disabled={saving === showcase.id} onClick={() => updatePresentation(showcase, "submit")}>Resubmit for review</Button></div></div>}
                <div className="mt-3 flex flex-wrap gap-2">{["published", "active"].includes(showcase.status) && <><Button size="sm" variant="outline" onClick={() => copyLink(showcase.slug)}><Copy data-icon="inline-start" />Copy link</Button><Button asChild size="sm" variant="outline"><Link href={`/showcase/${showcase.slug}`} target="_blank"><ExternalLink data-icon="inline-start" />Preview</Link></Button><Button asChild size="sm" variant="outline"><a href={`/api/showcase/${showcase.slug}/qr`}><QrCode data-icon="inline-start" />QR</a></Button><Button asChild size="sm" variant="outline"><a href={`/api/showcase/${showcase.slug}/brochure`}><Download data-icon="inline-start" />PDF</a></Button></>}{!["published", "active"].includes(showcase.status) && <p className="text-xs text-muted-foreground">Public links and downloads are available after approval.</p>}</div></div>
            </article>
          )
        })}
      </div>
      {eligible.length > 0 && <div className="mt-7 border-t border-border pt-5"><h3 className="text-sm font-semibold">Create a showcase from an eligible listing</h3><p className="mt-1 text-xs leading-relaxed text-muted-foreground">Only approved, available listings owned by your account can be showcased. Existing showcases do not use another credit.</p><div className="mt-3 flex flex-col gap-2">{eligible.map((listing) => <div key={listing._id} className="flex flex-col gap-3 rounded-lg bg-muted/40 p-3 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><p className="truncate text-sm font-medium">{listing.property_name}</p><p className="truncate text-xs text-muted-foreground">{listing.address || "Land2Land listing"}</p></div>{existingListingIds.has(listing._id) ? <Button asChild size="sm" variant="outline"><Link href={`/showcase/${data?.showcases.find((item) => item.listingId === listing._id)?.slug}`} target="_blank">Open existing showcase</Link></Button> : <Button size="sm" onClick={() => create(listing._id)} disabled={creating !== null || !data?.credits.enabled || data.credits.available < (data.settings?.creditCost ?? 100)}>{creating === listing._id ? "Creating…" : `Create Digital Showcase (${data?.settings?.creditCost ?? 100} credits)`}</Button>}</div>)}</div></div>}
      {eligible.length === 0 && (data?.showcases.length || 0) === 0 && <p className="mt-6 rounded-xl bg-muted/40 p-4 text-sm text-muted-foreground">When a listing is approved and available, you can turn it into a shareable digital showcase here.</p>}
    </section>
  )
}
