import { NextResponse } from "next/server"
import { z } from "zod"
import { getCurrentUser } from "@/lib/auth"
import { getDatabase } from "@/lib/mongodb"
import {
  ensureInvoiceIndexes,
  getInvoiceCompanyProfile,
  GSTIN_PATTERN,
  INVOICE_COLLECTIONS,
  isGstConfigured,
  normalizeCompanyProfile,
} from "@/lib/invoices"

export const dynamic = "force-dynamic"
export const revalidate = 0

const optionalText = (max: number) => z.string().trim().max(max).optional().default("")

const settingsSchema = z.object({
  legal_name: optionalText(160),
  trade_name: optionalText(120),
  address_lines: z.array(z.string().trim().max(160)).max(5).optional().default([]),
  state: optionalText(80),
  postal_code: optionalText(12),
  country: optionalText(80),
  email: z.union([z.literal(""), z.string().trim().email().max(160)]).optional().default(""),
  phone: optionalText(40),
  website: optionalText(160),
  gstin: z.union([z.literal(""), z.string().trim().toUpperCase().regex(GSTIN_PATTERN, "Enter a valid 15-character GSTIN.")]).optional().default(""),
  gst_rate: z.union([z.null(), z.number().gt(0).max(40)]).optional().default(null),
  invoice_prefix: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{1,8}$/, "Use 1-8 letters or digits.").optional().default("L2L"),
  footer_note: optionalText(400),
}).superRefine((value, ctx) => {
  const hasGstin = Boolean(value.gstin)
  const hasRate = value.gst_rate !== null
  if (hasGstin !== hasRate) {
    ctx.addIssue({ code: "custom", path: [hasGstin ? "gst_rate" : "gstin"], message: "GSTIN and GST rate must be set together, or both left empty." })
  }
  if (hasGstin && !value.legal_name) {
    ctx.addIssue({ code: "custom", path: ["legal_name"], message: "A legal name is required to issue GST tax invoices." })
  }
})

export async function GET() {
  const user = await getCurrentUser()
  if (!user || user.user_type !== "admin") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  try {
    const db = await getDatabase()
    const profile = await getInvoiceCompanyProfile(db)
    return NextResponse.json({ profile, gstConfigured: isGstConfigured(profile) })
  } catch (error) {
    console.error("[admin/invoice-settings] Failed to load:", error)
    return NextResponse.json({ error: "Could not load invoice settings." }, { status: 500 })
  }
}

export async function PUT(request: Request) {
  const user = await getCurrentUser()
  if (!user || user.user_type !== "admin") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Request must contain valid JSON." }, { status: 400 })
  }
  const parsed = settingsSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invoice settings are invalid.", issues: parsed.error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })) }, { status: 400 })
  }

  try {
    const db = await getDatabase()
    await ensureInvoiceIndexes(db)
    const profile = normalizeCompanyProfile(parsed.data)
    await db.collection(INVOICE_COLLECTIONS.settings).updateOne(
      { key: "company" },
      { $set: { ...profile, key: "company", updated_at: new Date(), updated_by: user._id } },
      { upsert: true },
    )
    return NextResponse.json({ profile, gstConfigured: isGstConfigured(profile) })
  } catch (error) {
    console.error("[admin/invoice-settings] Failed to save:", error)
    return NextResponse.json({ error: "Could not save invoice settings." }, { status: 500 })
  }
}
