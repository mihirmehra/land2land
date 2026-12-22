import { ObjectId } from "mongodb"
import { NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { getDatabase } from "@/lib/mongodb"
import { INVOICE_COLLECTIONS, renderInvoicePdf } from "@/lib/invoices"

export const dynamic = "force-dynamic"
export const revalidate = 0
export const runtime = "nodejs"

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser()
  if (!user || user.user_type !== "associate") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { id } = await params
  if (!ObjectId.isValid(id)) return NextResponse.json({ error: "Invoice not found." }, { status: 404 })

  try {
    const db = await getDatabase()
    // Ownership is part of the query, so another associate's invoice ID resolves to a plain 404.
    const invoice = await db.collection(INVOICE_COLLECTIONS.invoices).findOne({ _id: new ObjectId(id), agent_id: user._id })
    if (!invoice) return NextResponse.json({ error: "Invoice not found." }, { status: 404 })

    const pdf = await renderInvoicePdf(invoice)
    const fileName = `Land2Land-Invoice-${String(invoice.invoice_number).replace(/[^A-Za-z0-9-]/g, "-")}.pdf`
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    })
  } catch (error) {
    console.error("[agent/subscription/invoices/pdf] Failed to render invoice:", error)
    return NextResponse.json({ error: "Could not generate this invoice PDF." }, { status: 500 })
  }
}
