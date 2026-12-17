"use client"

import { useMemo, useState } from "react"
import useSWR from "swr"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

type PaymentRow = {
  id: string
  customer: { name: string; email: string }
  purchaseType: string
  product: string
  planCode: string
  amount: number
  currency: string
  status: string
  orderId: string
  paymentId: string
  gatewayStatus: string
  verifiedAt: string | null
  createdAt: string
}

type PaymentResponse = { payments: PaymentRow[]; pagination: { page: number; pages: number; total: number } }

const fetcher = async (url: string): Promise<PaymentResponse> => {
  const response = await fetch(url, { cache: "no-store", credentials: "include" })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || "Could not load payments.")
  return data
}

function dateLabel(value: string | null) {
  if (!value) return "—"
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
}

function statusVariant(status: string): "default" | "secondary" | "destructive" | "outline" {
  if (status === "paid") return "default"
  if (status === "failed" || status === "refunded") return "destructive"
  return "secondary"
}

export default function PaymentManagementPage() {
  const [status, setStatus] = useState("all")
  const [purchaseType, setPurchaseType] = useState("all")
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [page, setPage] = useState(1)
  const query = useMemo(() => {
    const params = new URLSearchParams({ page: String(page) })
    if (status !== "all") params.set("status", status)
    if (purchaseType !== "all") params.set("purchase_type", purchaseType)
    if (from) params.set("from", from)
    if (to) params.set("to", to)
    return params.toString()
  }, [from, page, purchaseType, status, to])
  const { data, error, isLoading } = useSWR<PaymentResponse>(`/api/admin/payments?${query}`, fetcher)

  function resetPage(callback: (value: string) => void, value: string) {
    setPage(1)
    callback(value)
  }

  return (
    <main className="flex flex-col gap-6">
      <header>
        <p className="text-sm text-muted-foreground">Auditable gateway records from paid and pending subscription orders</p>
        <h1 className="mt-1 text-2xl font-bold">Payment Management</h1>
      </header>
      <Card>
        <CardHeader>
          <CardTitle>Payment history</CardTitle>
          <CardDescription>Customer, product, order and verification data. No payment instrument details are stored or shown.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="flex flex-col gap-1.5 text-sm font-medium">Payment status
              <select className="h-10 rounded-md border border-input bg-background px-3 text-sm" value={status} onChange={(event) => resetPage(setStatus, event.target.value)}>
                <option value="all">All statuses</option><option value="pending">Pending</option><option value="paid">Paid</option><option value="failed">Failed</option><option value="refunded">Refunded</option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">Purchase type
              <select className="h-10 rounded-md border border-input bg-background px-3 text-sm" value={purchaseType} onChange={(event) => resetPage(setPurchaseType, event.target.value)}>
                <option value="all">All purchase types</option><option value="subscription">Subscription</option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">From date
              <Input type="date" value={from} onChange={(event) => resetPage(setFrom, event.target.value)} />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">To date
              <Input type="date" value={to} onChange={(event) => resetPage(setTo, event.target.value)} />
            </label>
          </div>
          {error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{error.message}</p>}
          {isLoading ? <p role="status" className="py-8 text-center text-sm text-muted-foreground">Loading payment records…</p> : data?.payments.length ? (
            <div className="overflow-x-auto rounded-md border border-border">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="bg-muted/50 text-xs text-muted-foreground"><tr>
                  <th className="px-4 py-3 font-medium">Customer / associate</th><th className="px-4 py-3 font-medium">Purchase</th><th className="px-4 py-3 font-medium">Amount</th><th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3 font-medium">Gateway IDs</th><th className="px-4 py-3 font-medium">Created / verified</th>
                </tr></thead>
                <tbody className="divide-y divide-border">
                  {data.payments.map((payment) => <tr key={payment.id}>
                    <td className="px-4 py-3"><p className="font-medium">{payment.customer.name}</p><p className="text-xs text-muted-foreground">{payment.customer.email || "Email unavailable"}</p></td>
                    <td className="px-4 py-3"><p>{payment.purchaseType}: {payment.product}</p><p className="text-xs text-muted-foreground">{payment.planCode}</p></td>
                    <td className="px-4 py-3 font-medium">{new Intl.NumberFormat("en-IN", { style: "currency", currency: payment.currency || "INR", maximumFractionDigits: 2 }).format(Number(payment.amount || 0))}</td>
                    <td className="px-4 py-3"><Badge variant={statusVariant(payment.status)}>{payment.status}</Badge>{payment.gatewayStatus && <p className="mt-1 text-xs text-muted-foreground">Gateway: {payment.gatewayStatus}</p>}</td>
                    <td className="max-w-64 px-4 py-3 text-xs"><p className="break-all">Order: {payment.orderId || "—"}</p><p className="mt-1 break-all text-muted-foreground">Payment: {payment.paymentId || "—"}</p></td>
                    <td className="px-4 py-3 text-xs"><p>{dateLabel(payment.createdAt)}</p><p className="mt-1 text-muted-foreground">Verified: {dateLabel(payment.verifiedAt)}</p></td>
                  </tr>)}
                </tbody>
              </table>
            </div>
          ) : <p className="rounded-md border border-dashed border-border p-8 text-center text-sm text-muted-foreground">{isLoading ? "Loading payment records…" : "No payment records match these filters."}</p>}
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">{data ? `${data.pagination.total} payment records` : ""}</p>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={!data || page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>Previous</Button>
              <span className="text-sm text-muted-foreground">Page {data?.pagination.page || page} of {Math.max(1, data?.pagination.pages || 1)}</span>
              <Button variant="outline" size="sm" disabled={!data || page >= data.pagination.pages} onClick={() => setPage((current) => current + 1)}>Next</Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </main>
  )
}
