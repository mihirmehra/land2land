"use client"

import useSWR from "swr"
import { useEffect, useState } from "react"
import Image from "next/image"
import { ExternalLink, RefreshCw, ShieldCheck, Search, ChevronLeft, ChevronRight } from "lucide-react"
import { notify } from "@/lib/notify"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"

type ShowcaseRecord = { _id: string; slug: string; status: string; created_at: string; submitted_at?: string; agent_id: string; listing_id: string; owner?: { username?: string; display_name?: string; email?: string; phone_number?: string }; listing?: { property_name?: string; main_thumbnail?: string }; plan_name?: string; associate_feedback?: string; enquiry_count?: number; last_enquiry_at?: string; enquiry_sources?: Record<string, number>; credit_refs?: Array<{ id: string; type: string; source: string; amount: number; at: string }> }
type AdminData = { creditsPerPage?: number; showcases: ShowcaseRecord[]; associates: Array<any>; transactions: Array<any>; settings: { brandName: string; permittedTemplates: string[]; creditCost: number; enabled: boolean; eligibleStatuses: string[]; allowEditPublished: boolean; requireApproval: boolean }; pagination: { page: number; pages: number; total: number }; summary: { total: number; pending: number; published: number; changesRequested: number; suspended: number; unavailable: number } }
const fetcher = async (url: string) => { const response = await fetch(url, { cache: "no-store" }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not load showcase management"); return data as AdminData }
const statusVariant = (status: string) => status === "published" || status === "active" ? "default" as const : status === "pending_review" ? "secondary" as const : "outline" as const

export default function ShowcaseManagementPage() {
  const [search, setSearch] = useState("")
  const [query, setQuery] = useState("")
  const [status, setStatus] = useState("")
  const [page, setPage] = useState(1)
  const endpoint = `/api/admin/showcases?page=${page}&limit=25${status ? `&status=${encodeURIComponent(status)}` : ""}${query ? `&q=${encodeURIComponent(query)}` : ""}`
  const { data, error, isLoading, mutate } = useSWR<AdminData>(endpoint, fetcher)
  const [busy, setBusy] = useState(false)
  const [brandName, setBrandName] = useState("Land2Land")
  const [templateAllowed, setTemplateAllowed] = useState(true)
  const [creditCost, setCreditCost] = useState("100")
  const [enabled, setEnabled] = useState(true)
  const [eligibleStatuses, setEligibleStatuses] = useState<string[]>(["available", "active"])
  const [allowEditPublished, setAllowEditPublished] = useState(false)
  const [requireApproval, setRequireApproval] = useState(true)
  useEffect(() => {
    if (!data?.settings) return
    setBrandName(data.settings.brandName)
    setTemplateAllowed(data.settings.permittedTemplates.includes("premium"))
    setCreditCost(String(data.settings.creditCost))
    setEnabled(data.settings.enabled)
    setEligibleStatuses(data.settings.eligibleStatuses)
    setAllowEditPublished(data.settings.allowEditPublished)
    setRequireApproval(data.settings.requireApproval)
  }, [data?.settings])
  const toggleStatus = (value: string, checked: boolean) => setEligibleStatuses((current) => checked ? [...new Set([...current, value])] : current.filter((item) => item !== value))
  const act = async (payload: Record<string, unknown>, promptText = "Add an audit reason for this action:") => {
    const reason = window.prompt(promptText)?.trim()
    if (!reason) return
    setBusy(true)
    try {
      const response = await fetch("/api/admin/showcases", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...payload, reason }) })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Could not apply action")
      notify.success("Showcase change saved and logged")
      await mutate()
    } catch (error) { notify.error(error instanceof Error ? error.message : "Could not apply action") }
    finally { setBusy(false) }
  }
  const creditAction = (record: any, action: "grant" | "deduct") => {
    const raw = window.prompt(`Number of showcase credits to ${action} (${data?.creditsPerPage ?? 100} credits = 1 showcase page):`)
    if (raw === null) return
    const amount = Number(raw)
    if (!Number.isSafeInteger(amount) || amount < 1) { notify.error("Enter a positive whole number of credits"); return }
    void act({ action, associateId: record.agent_id, amount })
  }
  const perform = (record: ShowcaseRecord, action: string) => {
    const prompts: Record<string, string> = { approve: "Add an approval audit note:", request_changes: "Explain the changes required:", reject: "Explain why this showcase is rejected:", suspend: "Explain why this showcase is suspended:", reactivate: "Add a reactivation audit note:", archive: "Explain why this showcase is archived:" }
    void act({ action, showcaseId: record._id }, prompts[action])
  }
  const summary = data?.summary

  return <main className="flex flex-col gap-6 p-4 md:p-8">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm font-medium text-primary">Land2Land administration</p><h1 className="mt-1 font-sans text-2xl font-semibold">Digital Property Showcases</h1><p className="mt-1 text-sm text-muted-foreground">Review submissions, manage public access and audit entitlement changes.</p></div><Button variant="outline" onClick={() => mutate()} disabled={isLoading}><RefreshCw data-icon="inline-start" />Refresh</Button></div>
    {error && <p role="alert" className="text-sm text-destructive">{error.message}</p>}
    <section aria-label="Showcase summary" className="grid gap-3 grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">{[["Total showcases", summary?.total], ["Pending review", summary?.pending], ["Published", summary?.published], ["Changes requested", summary?.changesRequested], ["Suspended", summary?.suspended], ["Archived / unavailable", summary?.unavailable]].map(([label, value]) => <Card key={String(label)}><CardContent className="p-4"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-2 text-2xl font-semibold">{isLoading ? "—" : value ?? 0}</p></CardContent></Card>)}</section>
    <Card><CardHeader><CardTitle>Showcase branding and templates</CardTitle><CardDescription>Configure public showcase branding and supported associate templates.</CardDescription></CardHeader><CardContent className="flex flex-col gap-4"><FieldGroup className="grid gap-4 md:grid-cols-[1fr_auto] md:items-end"><Field><FieldLabel htmlFor="showcase-brand-name">Brand name</FieldLabel><Input id="showcase-brand-name" value={brandName} maxLength={80} onChange={(event) => setBrandName(event.target.value)} /></Field><Field orientation="horizontal" className="min-h-10 items-center gap-2"><Checkbox id="showcase-premium-template" checked={templateAllowed} onCheckedChange={(checked) => setTemplateAllowed(checked === true)} /><FieldLabel htmlFor="showcase-premium-template">Allow the premium property template</FieldLabel></Field></FieldGroup>
      <FieldGroup className="grid gap-4 md:grid-cols-2">
        <Field><FieldLabel htmlFor="showcase-credit-cost">Credits per showcase</FieldLabel><Input id="showcase-credit-cost" type="number" inputMode="numeric" min={1} max={100000} step={1} value={creditCost} onChange={(event) => setCreditCost(event.target.value)} /><p className="text-xs text-muted-foreground">Plans grant {data?.creditsPerPage ?? 100} credits per showcase page. Changing this affects new showcases only; existing ones keep the cost they were charged.</p></Field>
        <Field><FieldLabel>Eligible listing statuses</FieldLabel><div className="flex flex-wrap gap-4 pt-1">{["available", "active"].map((item) => <div key={item} className="flex items-center gap-2"><Checkbox id={`showcase-status-${item}`} checked={eligibleStatuses.includes(item)} onCheckedChange={(checked) => toggleStatus(item, checked === true)} /><FieldLabel htmlFor={`showcase-status-${item}`} className="capitalize">{item}</FieldLabel></div>)}</div></Field>
        <Field orientation="horizontal" className="items-center gap-2"><Checkbox id="showcase-enabled" checked={enabled} onCheckedChange={(checked) => setEnabled(checked === true)} /><FieldLabel htmlFor="showcase-enabled">Showcase creation enabled</FieldLabel></Field>
        <Field orientation="horizontal" className="items-center gap-2"><Checkbox id="showcase-require-approval" checked={requireApproval} onCheckedChange={(checked) => setRequireApproval(checked === true)} /><FieldLabel htmlFor="showcase-require-approval">Require admin approval before publishing</FieldLabel></Field>
        <Field orientation="horizontal" className="items-center gap-2"><Checkbox id="showcase-allow-edit" checked={allowEditPublished} onCheckedChange={(checked) => setAllowEditPublished(checked === true)} /><FieldLabel htmlFor="showcase-allow-edit">Allow associates to edit published showcases</FieldLabel></Field>
      </FieldGroup>
      <div><Button disabled={busy || !brandName.trim() || !eligibleStatuses.length || !Number.isSafeInteger(Number(creditCost)) || Number(creditCost) < 1} onClick={() => void act({ action: "configure", brandName: brandName.trim(), permittedTemplates: templateAllowed ? ["premium"] : [], creditCost: Number(creditCost), enabled, eligibleStatuses, allowEditPublished, requireApproval })}>Save showcase settings</Button><p className="mt-2 text-xs text-muted-foreground">This action requires an audit reason. Disabling the template or creation prevents new showcases; existing showcases remain available.</p></div></CardContent></Card>
    <Card><CardHeader><CardTitle>Review queue</CardTitle><CardDescription>Search is server-side; moderation actions re-check listing ownership and eligibility.</CardDescription></CardHeader><CardContent className="flex flex-col gap-4">
      <form className="flex flex-wrap gap-2" onSubmit={(event) => { event.preventDefault(); setPage(1); setQuery(search.trim()) }}><div className="relative min-w-56 flex-1"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input className="pl-9" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search property, associate, email or ID" aria-label="Search showcases" /></div><select className="h-10 rounded-md border border-input bg-background px-3 text-sm" value={status} onChange={(event) => { setPage(1); setStatus(event.target.value) }} aria-label="Filter showcase status"><option value="">All statuses</option>{["pending_review", "changes_requested", "published", "suspended", "rejected", "archived"].map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}</select><Button type="submit" variant="outline">Search</Button></form>
      {isLoading ? <p className="py-8 text-center text-sm text-muted-foreground">Loading showcases…</p> : !data?.showcases.length ? <p className="py-8 text-center text-sm text-muted-foreground">No showcases match these filters.</p> : <div className="flex flex-col gap-3">{data.showcases.map((record) => <article key={record._id} className="flex flex-col gap-4 rounded-xl border border-border p-4 lg:flex-row lg:items-center lg:justify-between"><div className="flex min-w-0 gap-3">{record.listing?.main_thumbnail ? <Image src={record.listing.main_thumbnail} alt="" width={84} height={72} className="size-20 shrink-0 rounded-lg object-cover" unoptimized /> : <div className="size-20 shrink-0 rounded-lg bg-muted" />}<div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{record.listing?.property_name || "Listing unavailable"}</h3><Badge variant={statusVariant(record.status)}>{record.status.replaceAll("_", " ")}</Badge></div><p className="mt-1 text-sm text-muted-foreground">{record.owner?.display_name || record.owner?.username || record.agent_id} · {record.owner?.email || ""}{record.owner?.phone_number ? ` · ${record.owner.phone_number}` : ""}</p><p className="text-xs text-muted-foreground">Plan: {record.plan_name || "Unknown"} · Property: {record.listing_id} · Created: {record.created_at ? new Date(record.created_at).toLocaleDateString() : "—"}</p><p className="text-xs text-muted-foreground">Public URL: <span className="break-all">/showcase/{record.slug}</span> · Enquiries: {record.enquiry_count ?? 0}{Object.keys(record.enquiry_sources || {}).length ? ` (${Object.entries(record.enquiry_sources || {}).map(([source, count]) => `${source.replaceAll("_", " ")}: ${count}`).join(", ")})` : ""}{record.last_enquiry_at ? ` · Last: ${new Date(record.last_enquiry_at).toLocaleDateString()}` : ""}</p>{!!record.credit_refs?.length && <p className="break-all text-xs text-muted-foreground">Credit ref: {record.credit_refs.map((ref) => `${ref.source.replaceAll("_", " ")} ${ref.type} ${ref.amount} (${ref.id})`).join(" · ")}</p>}{record.associate_feedback && <p className="mt-1 text-sm text-amber-700">Associate feedback: {record.associate_feedback}</p>}<div className="mt-1 flex flex-wrap gap-3 text-xs"><a href={`/admin/showcases/${record._id}`} className="inline-flex items-center gap-1 text-primary">Review details <ExternalLink className="size-3" /></a>{["published", "active"].includes(record.status) && <a href={`/showcase/${record.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary">Public preview <ExternalLink className="size-3" /></a>}{["published", "active"].includes(record.status) && <><a href={`/api/showcase/${record.slug}/brochure?inline=1`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary">Brochure preview <ExternalLink className="size-3" /></a><a href={`/api/showcase/${record.slug}/brochure`} className="inline-flex items-center gap-1 text-primary">Download brochure</a></>}</div></div></div>
        <div className="flex flex-wrap gap-2">{record.status === "pending_review" && <><Button size="sm" disabled={busy} onClick={() => perform(record, "approve")}>Approve & publish</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => perform(record, "request_changes")}>Request changes</Button><Button size="sm" variant="destructive" disabled={busy} onClick={() => perform(record, "reject")}>Reject</Button></>}{["published", "active"].includes(record.status) && <Button size="sm" variant="outline" disabled={busy} onClick={() => perform(record, "suspend")}>Suspend</Button>}{record.status === "suspended" && <Button size="sm" disabled={busy} onClick={() => perform(record, "reactivate")}>Reactivate</Button>}{record.status !== "archived" && <Button size="sm" variant="outline" disabled={busy} onClick={() => perform(record, "archive")}>Archive</Button>}<Button size="sm" variant="outline" disabled={busy} onClick={() => creditAction(record, "grant")}>Grant credits</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => creditAction(record, "deduct")}>Deduct credits</Button></div></article>)}</div>}
      <div className="flex items-center justify-between border-t border-border pt-3"><p className="text-xs text-muted-foreground">{data?.pagination.total ?? 0} records · Page {data?.pagination.page ?? 1} of {data?.pagination.pages ?? 1}</p><div className="flex gap-2"><Button size="sm" variant="outline" disabled={page <= 1 || busy} onClick={() => setPage((value) => Math.max(1, value - 1))}><ChevronLeft className="size-4" />Previous</Button><Button size="sm" variant="outline" disabled={!data || page >= data.pagination.pages || busy} onClick={() => setPage((value) => value + 1)}>Next<ChevronRight className="size-4" /></Button></div></div>
    </CardContent></Card>
    <Card><CardHeader><CardTitle>Associate showcase balances</CardTitle><CardDescription>Adjustments require a reason and cannot deduct reserved or consumed credits.</CardDescription></CardHeader><CardContent className="flex flex-col gap-3">{data?.associates?.length ? data.associates.map((associate) => <div key={associate.agent_id} className="flex flex-col gap-3 rounded-xl border border-border p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-semibold">{associate.owner_name || associate.agent_id}</p><p className="text-xs text-muted-foreground">{associate.email} · {associate.plan_name} · {Math.max(0, Number(associate.granted || 0) - Number(associate.used || 0) - Number(associate.reserved || 0))} credits available · {Number(associate.reserved || 0)} reserved</p></div><div className="flex gap-2"><Button size="sm" variant="outline" disabled={busy} onClick={() => creditAction(associate, "grant")}>Grant credits</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => creditAction(associate, "deduct")}>Deduct credits</Button></div></div>) : <p className="text-sm text-muted-foreground">No associates with an active showcase-enabled subscription.</p>}</CardContent></Card>
    <Card><CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="size-4 text-primary" />Credit transaction audit</CardTitle><CardDescription>Recent grants, adjustments, reservations, releases and consumption.</CardDescription></CardHeader><CardContent className="flex flex-col gap-2">{data?.transactions.length ? data.transactions.map((transaction) => <div key={transaction._id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-3 last:border-0"><div><p className="text-sm font-medium capitalize">{String(transaction.type).replaceAll("_", " ")} · {String(transaction.source).replaceAll("_", " ")}</p><p className="text-xs text-muted-foreground">Associate {transaction.agent_id} · {transaction.created_at ? new Date(transaction.created_at).toLocaleString() : ""}{transaction.reason ? ` · ${transaction.reason}` : ""}</p></div><Badge variant="outline">{transaction.amount}</Badge></div>) : <p className="text-sm text-muted-foreground">No credit transactions yet.</p>}</CardContent></Card>
  </main>
}
