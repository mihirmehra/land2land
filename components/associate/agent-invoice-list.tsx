"use client"

import useSWR from "swr"
import { Download, Receipt } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

interface InvoiceRow {
  id: string
  invoiceNumber: string
  documentType: "tax_invoice" | "payment_receipt"
  issuedAt: string
  paidAt: string
  planName: string
  totalPaise: number
  paymentStatus: string
}

const fetcher = async (url: string): Promise<{ invoices: InvoiceRow[] }> => {
  const response = await fetch(url, { cache: "no-store", credentials: "include" })
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new Error(data?.error || "Could not load your invoices.")
  return data
}

const rupees = (paise: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(paise / 100)

const day = (value: string) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "-" : date.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric" })
}

export default function AgentInvoiceList() {
  const { data, error, isLoading } = useSWR("/api/agent/subscription/invoices", fetcher)

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base"><Receipt className="size-4 text-primary" aria-hidden="true" />Invoices and receipts</CardTitle>
        <CardDescription>Download a PDF for every plan payment that has been verified.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {isLoading && <div className="h-16 animate-pulse rounded-lg bg-muted" aria-label="Loading invoices" />}
        {error && <p role="alert" className="text-sm text-destructive">{error.message}</p>}
        {data && !data.invoices.length && (
          <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
            No invoices yet. One is created automatically after each successful plan payment.
          </p>
        )}
        {data?.invoices.map((invoice) => (
          <div key={invoice.id} className="flex flex-col gap-3 rounded-lg border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="truncate text-sm font-semibold">{invoice.invoiceNumber}</p>
                <Badge variant="secondary">{invoice.documentType === "tax_invoice" ? "Tax invoice" : "Receipt"}</Badge>
              </div>
              <p className="mt-0.5 text-xs text-muted-foreground">{invoice.planName} · paid {day(invoice.paidAt)}</p>
            </div>
            <div className="flex items-center justify-between gap-3 sm:justify-end">
              <p className="text-sm font-bold">{rupees(invoice.totalPaise)}</p>
              <Button asChild size="sm" variant="outline">
                <a href={`/api/agent/subscription/invoices/${invoice.id}/pdf`} download>
                  <Download className="size-4" aria-hidden="true" />
                  <span>Download PDF</span>
                  <span className="sr-only"> for invoice {invoice.invoiceNumber}</span>
                </a>
              </Button>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
