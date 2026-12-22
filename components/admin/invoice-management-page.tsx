"use client"

import { useEffect, useState, type FormEvent } from "react"
import useSWR, { mutate } from "swr"
import { Download, Loader2, Save } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { notify } from "@/lib/notify"
import HelpLink from "@/components/help/help-link"

interface CompanyProfile {
  legal_name: string
  trade_name: string
  address_lines: string[]
  state: string
  postal_code: string
  country: string
  email: string
  phone: string
  website: string
  gstin: string
  gst_rate: number | null
  invoice_prefix: string
  footer_note: string
}

interface AdminInvoiceRow {
  id: string
  invoiceNumber: string
  documentType: "tax_invoice" | "payment_receipt"
  issuedAt: string
  planName: string
  totalPaise: number
  customerName: string
  razorpayPaymentId: string
}

const SETTINGS_URL = "/api/admin/invoice-settings"

const fetcher = async <T,>(url: string): Promise<T> => {
  const response = await fetch(url, { cache: "no-store", credentials: "include" })
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new Error(data?.error || "Request failed")
  return data as T
}

const rupees = (paise: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(paise / 100)

export default function InvoiceManagementPage() {
  const settings = useSWR<{ profile: CompanyProfile; gstConfigured: boolean }>(SETTINGS_URL, fetcher)
  const [search, setSearch] = useState("")
  const invoicesKey = `/api/admin/invoices${search.trim() ? `?q=${encodeURIComponent(search.trim())}` : ""}`
  const invoices = useSWR<{ invoices: AdminInvoiceRow[] }>(invoicesKey, fetcher)

  const [form, setForm] = useState<CompanyProfile | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (settings.data && !form) setForm(settings.data.profile)
  }, [settings.data, form])

  const update = <K extends keyof CompanyProfile>(key: K, value: CompanyProfile[K]) =>
    setForm((current) => (current ? { ...current, [key]: value } : current))

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!form || saving) return
    setSaving(true)
    try {
      const response = await fetch(SETTINGS_URL, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ ...form, gst_rate: form.gst_rate }),
      })
      const data = await response.json().catch(() => null)
      if (!response.ok) throw new Error(data?.error || "Could not save invoice settings.")
      setForm(data.profile)
      await mutate(SETTINGS_URL, data, { revalidate: false })
      notify.success("Invoice settings saved", { id: "invoice-settings", description: "New invoices will use these business details. Issued invoices are unchanged." })
    } catch (error) {
      notify.error("Could not save settings", { id: "invoice-settings", description: error instanceof Error ? error.message : "Please try again." })
    } finally {
      setSaving(false)
    }
  }

  if (settings.error) return <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-5 text-sm text-destructive">{settings.error.message}</div>
  if (!form) return <div className="h-64 animate-pulse rounded-2xl bg-muted" aria-label="Loading invoice settings" />

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">Billing documents for plan payments</p>
          <h1 className="mt-1 text-2xl font-bold text-foreground">Invoice Settings</h1>
        </div>
        <HelpLink slug="admin-invoice-settings" />
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-lg">Business details</CardTitle>
            <Badge variant={settings.data?.gstConfigured ? "default" : "secondary"}>
              {settings.data?.gstConfigured ? "GST tax invoices" : "Payment receipts (no GST)"}
            </Badge>
          </div>
          <CardDescription>
            Without a GSTIN and GST rate, associates receive a payment receipt. With both, they receive a GST tax invoice. Plan prices are treated as GST-inclusive.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={save} className="flex flex-col gap-5">
            <div className="grid gap-4 md:grid-cols-2">
              <Field id="legal_name" label="Registered legal name" value={form.legal_name} onChange={(value) => update("legal_name", value)} />
              <Field id="trade_name" label="Brand name" value={form.trade_name} onChange={(value) => update("trade_name", value)} />
              <div className="flex flex-col gap-2 md:col-span-2">
                <Label htmlFor="address_lines">Registered address</Label>
                <Textarea
                  id="address_lines"
                  rows={3}
                  value={form.address_lines.join("\n")}
                  onChange={(event) => update("address_lines", event.target.value.split("\n").slice(0, 5))}
                  placeholder={"Building, street\nArea, city"}
                />
                <p className="text-xs text-muted-foreground">One line per row, up to five lines.</p>
              </div>
              <Field id="state" label="State (used to split CGST/SGST and IGST)" value={form.state} onChange={(value) => update("state", value)} />
              <Field id="postal_code" label="PIN code" value={form.postal_code} onChange={(value) => update("postal_code", value)} inputMode="numeric" />
              <Field id="email" label="Billing email" type="email" value={form.email} onChange={(value) => update("email", value)} />
              <Field id="phone" label="Billing phone" value={form.phone} onChange={(value) => update("phone", value)} inputMode="tel" />
              <Field id="website" label="Website" value={form.website} onChange={(value) => update("website", value)} />
              <Field id="invoice_prefix" label="Invoice number prefix" value={form.invoice_prefix} onChange={(value) => update("invoice_prefix", value.toUpperCase())} maxLength={8} />
              <Field id="gstin" label="GSTIN" value={form.gstin} onChange={(value) => update("gstin", value.toUpperCase())} maxLength={15} />
              <div className="flex flex-col gap-2">
                <Label htmlFor="gst_rate">GST rate (%)</Label>
                <Input
                  id="gst_rate"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={40}
                  step="0.01"
                  value={form.gst_rate ?? ""}
                  onChange={(event) => update("gst_rate", event.target.value === "" ? null : Number(event.target.value))}
                />
              </div>
              <div className="flex flex-col gap-2 md:col-span-2">
                <Label htmlFor="footer_note">Footer note</Label>
                <Textarea id="footer_note" rows={2} maxLength={400} value={form.footer_note} onChange={(event) => update("footer_note", event.target.value)} />
              </div>
            </div>
            <Button type="submit" disabled={saving} className="self-start">
              {saving ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
              {saving ? "Saving…" : "Save settings"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Issued invoices</CardTitle>
          <CardDescription>Every verified plan payment has exactly one invoice. Issued invoices keep the details they were created with.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex flex-col gap-2 sm:max-w-sm">
            <Label htmlFor="invoice-search">Search invoices</Label>
            <Input id="invoice-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Invoice number, name, email or payment ID" />
          </div>
          {invoices.isLoading && <div className="h-16 animate-pulse rounded-lg bg-muted" aria-label="Loading invoices" />}
          {invoices.error && <p role="alert" className="text-sm text-destructive">{invoices.error.message}</p>}
          {invoices.data && !invoices.data.invoices.length && <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">No invoices found.</p>}
          {invoices.data?.invoices.map((invoice) => (
            <div key={invoice.id} className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-sm font-semibold">{invoice.invoiceNumber}</p>
                  <Badge variant="secondary">{invoice.documentType === "tax_invoice" ? "Tax invoice" : "Receipt"}</Badge>
                </div>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">{invoice.customerName} · {invoice.planName} · {invoice.razorpayPaymentId}</p>
              </div>
              <div className="flex items-center justify-between gap-3 sm:justify-end">
                <p className="text-sm font-bold">{rupees(invoice.totalPaise)}</p>
                <Button asChild size="sm" variant="outline">
                  <a href={`/api/admin/invoices/${invoice.id}/pdf`} download>
                    <Download className="size-4" aria-hidden="true" />
                    <span>PDF</span>
                    <span className="sr-only"> for invoice {invoice.invoiceNumber}</span>
                  </a>
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}

function Field({ id, label, value, onChange, type = "text", ...rest }: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  type?: string
  inputMode?: "numeric" | "tel"
  maxLength?: number
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type={type} value={value} onChange={(event) => onChange(event.target.value)} {...rest} />
    </div>
  )
}
