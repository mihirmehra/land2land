import { NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { getDatabase } from "@/lib/mongodb"
import { SUBSCRIPTION_COLLECTIONS } from "@/lib/agent-subscriptions"
import { ensureInvoiceIndexes, INVOICE_COLLECTIONS, issueInvoiceForPayment, serializeInvoice } from "@/lib/invoices"

export const dynamic = "force-dynamic"
export const revalidate = 0
export const runtime = "nodejs"

export async function GET() {
  const user = await getCurrentUser()
  if (!user || user.user_type !== "associate") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  try {
    const db = await getDatabase()
    await ensureInvoiceIndexes(db)

    // Backfill invoices for verified payments that were completed before invoicing existed
    // or whose first attempt failed. Issuance is idempotent per payment.
    const paidPayments = await db.collection(SUBSCRIPTION_COLLECTIONS.payments)
      .find({ agent_id: user._id, provider: "razorpay", status: "paid", provider_payment_status: "captured" })
      .project({ _id: 1 })
      .sort({ created_at: -1 })
      .limit(50)
      .toArray()
    const invoiced = new Set(
      (await db.collection(INVOICE_COLLECTIONS.invoices)
        .find({ agent_id: user._id, payment_id: { $in: paidPayments.map((payment) => payment._id) } })
        .project({ payment_id: 1 })
        .toArray()).map((invoice) => String(invoice.payment_id)),
    )
    for (const payment of paidPayments.filter((payment) => !invoiced.has(String(payment._id)))) {
      try {
        await issueInvoiceForPayment(db, payment._id)
      } catch (error) {
        console.error("[agent/subscription/invoices] Backfill skipped:", error instanceof Error ? error.message : "unknown")
      }
    }

    const invoices = await db.collection(INVOICE_COLLECTIONS.invoices)
      .find({ agent_id: user._id })
      .sort({ issued_at: -1 })
      .limit(100)
      .toArray()
    return NextResponse.json({ invoices: invoices.map(serializeInvoice) })
  } catch (error) {
    console.error("[agent/subscription/invoices] Failed to list invoices:", error)
    return NextResponse.json({ error: "Could not load your invoices." }, { status: 500 })
  }
}
