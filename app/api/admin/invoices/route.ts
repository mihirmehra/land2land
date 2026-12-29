import { NextResponse } from "next/server"
import { requireAdminApi } from "@/lib/api-auth"
import { getCurrentUser } from "@/lib/auth"
import { getDatabase } from "@/lib/mongodb"
import { INVOICE_COLLECTIONS, serializeInvoice } from "@/lib/invoices"

export const dynamic = "force-dynamic"
export const revalidate = 0

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

export async function GET(request: Request) {
  const auth = await requireAdminApi("payments.view")
    if (!auth.ok) return auth.response
    const user = auth.user

  try {
    const query = new URL(request.url).searchParams.get("q")?.trim().slice(0, 80) || ""
    const filter: Record<string, unknown> = {}
    if (query) {
      const pattern = new RegExp(escapeRegex(query), "i")
      filter.$or = [
        { invoice_number: pattern },
        { provider_payment_id: pattern },
        { "snapshot.customer.name": pattern },
        { "snapshot.customer.email": pattern },
        { "snapshot.subscription.plan_name": pattern },
      ]
    }
    const db = await getDatabase()
    const invoices = await db.collection(INVOICE_COLLECTIONS.invoices).find(filter).sort({ issued_at: -1 }).limit(100).toArray()
    return NextResponse.json({ invoices: invoices.map(serializeInvoice) })
  } catch (error) {
    console.error("[admin/invoices] Failed to list invoices:", error)
    return NextResponse.json({ error: "Could not load invoices." }, { status: 500 })
  }
}
