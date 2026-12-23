import { readFile } from "node:fs/promises"
import path from "node:path"
import { ObjectId, type Db } from "mongodb"
import PDFDocument from "pdfkit"
import { runAgentTransaction, SUBSCRIPTION_COLLECTIONS } from "@/lib/agent-subscriptions"

export const INVOICE_COLLECTIONS = {
  invoices: "subscription_invoices",
  settings: "invoice_settings",
  counters: "invoice_counters",
} as const

export const GSTIN_PATTERN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/

export interface InvoiceCompanyProfile {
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

export const EMPTY_COMPANY_PROFILE: InvoiceCompanyProfile = {
  legal_name: "",
  trade_name: "Land2Land",
  address_lines: [],
  state: "",
  postal_code: "",
  country: "India",
  email: "",
  phone: "",
  website: "",
  gstin: "",
  gst_rate: null,
  invoice_prefix: "L2L",
  footer_note: "",
}

export type InvoiceTaxSplit = "none" | "combined" | "intra_state" | "inter_state"

export interface InvoiceTax {
  gst_applicable: boolean
  rate: number
  split: InvoiceTaxSplit
  taxable_paise: number
  gst_paise: number
  cgst_paise: number
  sgst_paise: number
  igst_paise: number
}

export interface InvoiceSnapshot {
  document_type: "tax_invoice" | "payment_receipt"
  company: InvoiceCompanyProfile
  customer: { name: string; email: string; phone: string; state: string; reference: string }
  payment: {
    razorpay_payment_id: string
    razorpay_order_id: string
    status: "captured"
    paid_at: Date
    currency: "INR"
  }
  subscription: {
    plan_code: string
    plan_name: string
    billing_cycle: string
    starts_at: Date | null
    expires_at: Date | null
    validity_label: string
  }
  line: { description: string; quantity: number; unit_amount_paise: number; discount_paise: number }
  tax: InvoiceTax
  total_paise: number
}

export class InvoiceError extends Error {
  constructor(message: string, readonly status = 400, readonly code = "INVOICE_ERROR") {
    super(message)
    this.name = "InvoiceError"
  }
}

export function normalizeCompanyProfile(input: Partial<InvoiceCompanyProfile> | null | undefined): InvoiceCompanyProfile {
  const source = input ?? {}
  const text = (value: unknown, max = 200) => (typeof value === "string" ? value.trim().slice(0, max) : "")
  const gstin = text(source.gstin, 15).toUpperCase()
  const rate = Number(source.gst_rate)
  return {
    legal_name: text(source.legal_name),
    trade_name: text(source.trade_name) || EMPTY_COMPANY_PROFILE.trade_name,
    address_lines: Array.isArray(source.address_lines)
      ? source.address_lines.map((line) => text(line, 160)).filter(Boolean).slice(0, 5)
      : [],
    state: text(source.state, 80),
    postal_code: text(source.postal_code, 12),
    country: text(source.country, 80) || EMPTY_COMPANY_PROFILE.country,
    email: text(source.email, 160),
    phone: text(source.phone, 40),
    website: text(source.website, 160),
    gstin: GSTIN_PATTERN.test(gstin) ? gstin : "",
    gst_rate: Number.isFinite(rate) && rate > 0 && rate <= 40 ? rate : null,
    invoice_prefix: (text(source.invoice_prefix, 8).toUpperCase().replace(/[^A-Z0-9]/g, "")) || EMPTY_COMPANY_PROFILE.invoice_prefix,
    footer_note: text(source.footer_note, 400),
  }
}

export async function getInvoiceCompanyProfile(db: Db): Promise<InvoiceCompanyProfile> {
  const stored = await db.collection(INVOICE_COLLECTIONS.settings).findOne({ key: "company" })
  return normalizeCompanyProfile(stored as Partial<InvoiceCompanyProfile> | null)
}

export function isGstConfigured(profile: InvoiceCompanyProfile) {
  return Boolean(profile.legal_name && profile.gstin && profile.gst_rate && profile.gst_rate > 0)
}

const normalizeState = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ")

/**
 * Plan prices are GST-inclusive amounts that Razorpay captured, so tax is extracted from the
 * paid total instead of being added on top of it. Without a configured GSTIN and rate no tax
 * is shown at all.
 */
export function computeInvoiceTax(input: {
  totalPaise: number
  profile: InvoiceCompanyProfile
  customerState: string
}): InvoiceTax {
  const total = Math.max(0, Math.round(input.totalPaise))
  if (!isGstConfigured(input.profile)) {
    return { gst_applicable: false, rate: 0, split: "none", taxable_paise: total, gst_paise: 0, cgst_paise: 0, sgst_paise: 0, igst_paise: 0 }
  }
  const rate = Number(input.profile.gst_rate)
  const taxable = Math.round((total * 100) / (100 + rate))
  const gst = total - taxable
  const companyState = normalizeState(input.profile.state)
  const customerState = normalizeState(input.customerState)
  if (!companyState || !customerState) {
    return { gst_applicable: true, rate, split: "combined", taxable_paise: taxable, gst_paise: gst, cgst_paise: 0, sgst_paise: 0, igst_paise: 0 }
  }
  if (companyState === customerState) {
    const cgst = Math.floor(gst / 2)
    return { gst_applicable: true, rate, split: "intra_state", taxable_paise: taxable, gst_paise: gst, cgst_paise: cgst, sgst_paise: gst - cgst, igst_paise: 0 }
  }
  return { gst_applicable: true, rate, split: "inter_state", taxable_paise: taxable, gst_paise: gst, cgst_paise: 0, sgst_paise: 0, igst_paise: gst }
}

/** Indian financial year label for a date, e.g. 2026-27 for any day from 1 Apr 2026 to 31 Mar 2027. */
export function financialYearLabel(date: Date) {
  const istMonth = Number(new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", month: "numeric" }).format(date))
  const istYear = Number(new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", year: "numeric" }).format(date))
  const startYear = istMonth >= 4 ? istYear : istYear - 1
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`
}

export function formatInvoiceNumber(prefix: string, financialYear: string, sequence: number) {
  return `${prefix}/${financialYear}/${String(sequence).padStart(6, "0")}`
}

export async function ensureInvoiceIndexes(db: Db) {
  await Promise.all([
    db.collection(INVOICE_COLLECTIONS.invoices).createIndex({ payment_id: 1 }, { unique: true, name: "invoice_payment_unique" }),
    db.collection(INVOICE_COLLECTIONS.invoices).createIndex({ invoice_number: 1 }, { unique: true, name: "invoice_number_unique" }),
    db.collection(INVOICE_COLLECTIONS.invoices).createIndex({ agent_id: 1, created_at: -1 }, { name: "invoice_agent_history" }),
    db.collection(INVOICE_COLLECTIONS.invoices).createIndex({ created_at: -1 }, { name: "invoice_created_at" }),
    db.collection(INVOICE_COLLECTIONS.settings).createIndex({ key: 1 }, { unique: true, name: "invoice_settings_key_unique" }),
  ])
}

function validityLabel(plan: { billing_cycle?: string; duration_days?: number | null }) {
  const labels: Record<string, string> = { monthly: "1 month", quarterly: "3 months", half_yearly: "6 months", yearly: "12 months" }
  if (plan.billing_cycle && labels[plan.billing_cycle]) return labels[plan.billing_cycle]
  if (plan.duration_days) return `${plan.duration_days} days`
  return "As per plan"
}

/**
 * Issues exactly one invoice for a successfully captured Razorpay payment. Safe to call repeatedly
 * and concurrently: the unique payment index plus the transactional counter guarantee a single
 * invoice and no skipped sequence numbers.
 */
export async function issueInvoiceForPayment(db: Db, paymentIdValue: ObjectId | string) {
  const paymentId = typeof paymentIdValue === "string" ? new ObjectId(paymentIdValue) : paymentIdValue
  await ensureInvoiceIndexes(db)

  const existing = await db.collection(INVOICE_COLLECTIONS.invoices).findOne({ payment_id: paymentId })
  if (existing) return existing

  const payment = await db.collection(SUBSCRIPTION_COLLECTIONS.payments).findOne({ _id: paymentId })
  if (!payment) throw new InvoiceError("Payment record not found.", 404, "PAYMENT_NOT_FOUND")
  if (
    payment.status !== "paid" ||
    payment.provider !== "razorpay" ||
    payment.provider_payment_status !== "captured" ||
    typeof payment.provider_payment_id !== "string" ||
    !payment.provider_order_id ||
    !payment.subscription_id
  ) {
    throw new InvoiceError("An invoice can only be issued for a verified, captured payment.", 409, "PAYMENT_NOT_CAPTURED")
  }

  const [profile, subscription, customer] = await Promise.all([
    getInvoiceCompanyProfile(db),
    db.collection(SUBSCRIPTION_COLLECTIONS.subscriptions).findOne({ _id: payment.subscription_id }),
    db.collection("users").findOne({ _id: payment.agent_id }, { projection: { username: 1, display_name: 1, name: 1, email: 1, phone_number: 1, state: 1 } }),
  ])

  const totalPaise = Number(payment.amount_paise)
  if (!Number.isSafeInteger(totalPaise) || totalPaise <= 0) throw new InvoiceError("Payment amount is invalid.", 409, "PAYMENT_AMOUNT_INVALID")

  const customerState = typeof customer?.state === "string" ? customer.state : ""
  const tax = computeInvoiceTax({ totalPaise, profile, customerState })
  const paidAt: Date = payment.verified_at instanceof Date ? payment.verified_at : (payment.updated_at ?? new Date())
  const snapshot: InvoiceSnapshot = {
    document_type: tax.gst_applicable ? "tax_invoice" : "payment_receipt",
    company: profile,
    customer: {
      name: String(customer?.display_name || customer?.name || customer?.username || "Land2Land associate"),
      email: String(customer?.email || ""),
      phone: String(customer?.phone_number || ""),
      state: customerState,
      reference: payment.agent_id.toHexString(),
    },
    payment: {
      razorpay_payment_id: payment.provider_payment_id,
      razorpay_order_id: payment.provider_order_id,
      status: "captured",
      paid_at: paidAt,
      currency: "INR",
    },
    subscription: {
      plan_code: String(payment.plan_code),
      plan_name: String(payment.plan_name || subscription?.plan_name || payment.plan_code),
      billing_cycle: String(subscription?.plan_billing_cycle || ""),
      starts_at: subscription?.starts_at ?? null,
      expires_at: subscription?.expires_at ?? null,
      validity_label: validityLabel({ billing_cycle: subscription?.plan_billing_cycle, duration_days: subscription?.plan_duration_days }),
    },
    line: {
      description: `${payment.plan_name || payment.plan_code} subscription plan`,
      quantity: 1,
      unit_amount_paise: totalPaise,
      discount_paise: 0,
    },
    tax,
    total_paise: totalPaise,
  }

  try {
    return await runAgentTransaction(async (txDb, session) => {
      const duplicate = await txDb.collection(INVOICE_COLLECTIONS.invoices).findOne({ payment_id: paymentId }, { session })
      if (duplicate) return duplicate
      const issuedAt = new Date()
      const financialYear = financialYearLabel(issuedAt)
      const counter = await txDb.collection<{ _id: string; sequence: number }>(INVOICE_COLLECTIONS.counters).findOneAndUpdate(
        { _id: `subscription_invoice:${financialYear}` },
        { $inc: { sequence: 1 }, $set: { updated_at: issuedAt } },
        { upsert: true, returnDocument: "after", session },
      )
      const sequence = Number(counter?.sequence)
      if (!Number.isSafeInteger(sequence) || sequence < 1) throw new InvoiceError("Could not allocate an invoice number.", 500, "COUNTER_FAILED")
      const doc = {
        invoice_number: formatInvoiceNumber(profile.invoice_prefix, financialYear, sequence),
        financial_year: financialYear,
        sequence,
        payment_id: paymentId,
        agent_id: payment.agent_id,
        subscription_id: payment.subscription_id,
        provider_payment_id: payment.provider_payment_id,
        status: "issued" as const,
        snapshot,
        issued_at: issuedAt,
        created_at: issuedAt,
      }
      const inserted = await txDb.collection(INVOICE_COLLECTIONS.invoices).insertOne(doc, { session })
      return { ...doc, _id: inserted.insertedId }
    })
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && (error as { code?: number }).code === 11000) {
      const raced = await db.collection(INVOICE_COLLECTIONS.invoices).findOne({ payment_id: paymentId })
      if (raced) return raced
    }
    throw error
  }
}

export function serializeInvoice(invoice: Record<string, any>) {
  const snapshot = invoice.snapshot as InvoiceSnapshot
  return {
    id: String(invoice._id),
    invoiceNumber: invoice.invoice_number as string,
    documentType: snapshot.document_type,
    issuedAt: invoice.issued_at,
    paidAt: snapshot.payment.paid_at,
    planName: snapshot.subscription.plan_name,
    planCode: snapshot.subscription.plan_code,
    totalPaise: snapshot.total_paise,
    currency: snapshot.payment.currency,
    paymentStatus: snapshot.payment.status,
    razorpayPaymentId: snapshot.payment.razorpay_payment_id,
    status: invoice.status as string,
    customerName: snapshot.customer.name,
    agentId: String(invoice.agent_id),
  }
}

const money = (paise: number) =>
  `INR ${(paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const dateOnly = (value: Date | string | null | undefined) => {
  if (!value) return "-"
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? "-"
    : date.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric" })
}

const BRAND = "#174d36"
const MUTED = "#5b6b63"
const RULE = "#d8e0dc"

async function loadLogo() {
  try {
    return await readFile(path.join(process.cwd(), "public", "logo.png"))
  } catch {
    return null
  }
}

/** Renders the A4 PDF from the immutable snapshot, so repeated downloads are byte-for-byte stable in content. */
export async function renderInvoicePdf(invoice: Record<string, any>): Promise<Buffer> {
  const snapshot = invoice.snapshot as InvoiceSnapshot
  const { company, customer, payment, subscription, line, tax } = snapshot
  const isTaxInvoice = snapshot.document_type === "tax_invoice"
  const title = isTaxInvoice ? "TAX INVOICE" : "PAYMENT RECEIPT"
  const logo = await loadLogo()

  const doc = new PDFDocument({
    size: "A4",
    margin: 40,
    info: { Title: `${title} ${invoice.invoice_number}`, Author: company.legal_name || company.trade_name },
  })
  const chunks: Buffer[] = []
  doc.on("data", (chunk) => chunks.push(Buffer.from(chunk)))
  const finished = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)))
    doc.on("error", reject)
  })

  const left = 40
  const right = doc.page.width - 40
  const width = right - left

  // Header: brand on the left, document identity on the right.
  if (logo) {
    try {
      doc.image(logo, left, 40, { height: 44 })
    } catch {
      doc.font("Helvetica-Bold").fontSize(20).fillColor(BRAND).text(company.trade_name, left, 48)
    }
  } else {
    doc.font("Helvetica-Bold").fontSize(20).fillColor(BRAND).text(company.trade_name, left, 48)
  }
  doc.font("Helvetica-Bold").fontSize(18).fillColor(BRAND).text(title, left, 40, { width, align: "right" })
  doc.font("Helvetica").fontSize(10).fillColor("#111111")
    .text(`Invoice no: ${invoice.invoice_number}`, left, 64, { width, align: "right" })
    .text(`Invoice date: ${dateOnly(invoice.issued_at)}`, left, 78, { width, align: "right" })
  doc.moveTo(left, 100).lineTo(right, 100).lineWidth(1).strokeColor(BRAND).stroke()

  // Seller and buyer blocks.
  const colWidth = (width - 20) / 2
  const blockTop = 112
  doc.font("Helvetica-Bold").fontSize(8).fillColor(MUTED).text("FROM", left, blockTop)
  doc.font("Helvetica-Bold").fontSize(11).fillColor("#111111").text(company.legal_name || company.trade_name, left, blockTop + 12, { width: colWidth })
  doc.font("Helvetica").fontSize(9).fillColor("#222222")
  const sellerLines = [
    ...company.address_lines,
    [company.state, company.postal_code].filter(Boolean).join(" - "),
    company.country,
    company.email && `Email: ${company.email}`,
    company.phone && `Phone: ${company.phone}`,
    company.website,
    company.gstin && `GSTIN: ${company.gstin}`,
  ].filter(Boolean) as string[]
  if (!company.legal_name && !sellerLines.length) sellerLines.push("Registered business details are not yet configured.")
  doc.text(sellerLines.join("\n"), left, doc.y + 2, { width: colWidth })
  const sellerBottom = doc.y

  const buyerX = left + colWidth + 20
  doc.font("Helvetica-Bold").fontSize(8).fillColor(MUTED).text("BILLED TO", buyerX, blockTop)
  doc.font("Helvetica-Bold").fontSize(11).fillColor("#111111").text(customer.name, buyerX, blockTop + 12, { width: colWidth })
  doc.font("Helvetica").fontSize(9).fillColor("#222222")
  const buyerLines = [
    customer.email && `Email: ${customer.email}`,
    customer.phone && `Phone: ${customer.phone}`,
    customer.state && `State: ${customer.state}`,
    `Account ref: ${customer.reference}`,
  ].filter(Boolean) as string[]
  doc.text(buyerLines.join("\n"), buyerX, doc.y + 2, { width: colWidth })

  // Payment and plan details.
  let y = Math.max(sellerBottom, doc.y) + 18
  doc.roundedRect(left, y, width, 76, 4).fillAndStroke("#f4f8f6", RULE)
  const details: Array<[string, string]> = [
    ["Payment status", "Paid (captured)"],
    ["Payment date", dateOnly(payment.paid_at)],
    ["Razorpay payment ID", payment.razorpay_payment_id],
    ["Razorpay order ID", payment.razorpay_order_id],
    ["Subscription plan", subscription.plan_name],
    ["Validity", subscription.validity_label],
    ["Starts", dateOnly(subscription.starts_at)],
    ["Ends", dateOnly(subscription.expires_at)],
  ]
  const cellWidth = width / 2 - 20
  details.forEach(([label, value], index) => {
    const column = index % 2
    const row = Math.floor(index / 2)
    const cx = left + 12 + column * (width / 2)
    const cy = y + 10 + row * 16
    doc.font("Helvetica").fontSize(8).fillColor(MUTED).text(label, cx, cy, { width: 92, lineBreak: false })
    doc.font("Helvetica-Bold").fontSize(8.5).fillColor("#111111").text(value, cx + 96, cy, { width: cellWidth - 96, lineBreak: false, ellipsis: true })
  })

  // Line items.
  y += 92
  const cols = [
    { label: "Description", x: left, w: 190, align: "left" as const },
    { label: "Qty", x: left + 190, w: 30, align: "right" as const },
    { label: "Rate", x: left + 220, w: 75, align: "right" as const },
    { label: "Discount", x: left + 295, w: 65, align: "right" as const },
    { label: "Taxable", x: left + 360, w: 75, align: "right" as const },
    { label: "Amount", x: left + 435, w: width - 435, align: "right" as const },
  ]
  doc.rect(left, y, width, 20).fill(BRAND)
  doc.font("Helvetica-Bold").fontSize(8.5).fillColor("#ffffff")
  cols.forEach((col) => doc.text(col.label, col.x + 6, y + 6, { width: col.w - 12, align: col.align, lineBreak: false }))
  y += 20
  const rowHeight = 30
  doc.font("Helvetica").fontSize(9).fillColor("#111111")
  const values = [
    line.description,
    String(line.quantity),
    money(line.unit_amount_paise),
    money(line.discount_paise),
    money(tax.taxable_paise),
    money(snapshot.total_paise),
  ]
  cols.forEach((col, i) => doc.text(values[i], col.x + 6, y + 8, { width: col.w - 12, align: col.align, lineBreak: i === 0 }))
  y += rowHeight
  doc.moveTo(left, y).lineTo(right, y).lineWidth(0.5).strokeColor(RULE).stroke()

  // Totals.
  y += 12
  const totalsX = left + width - 240
  const totalRows: Array<[string, string, boolean]> = [["Taxable amount", money(tax.taxable_paise), false]]
  if (tax.gst_applicable) {
    if (tax.split === "intra_state") {
      totalRows.push([`CGST @ ${tax.rate / 2}%`, money(tax.cgst_paise), false], [`SGST @ ${tax.rate / 2}%`, money(tax.sgst_paise), false])
    } else if (tax.split === "inter_state") {
      totalRows.push([`IGST @ ${tax.rate}%`, money(tax.igst_paise), false])
    } else {
      totalRows.push([`GST @ ${tax.rate}%`, money(tax.gst_paise), false])
    }
  }
  totalRows.push(["Total paid", money(snapshot.total_paise), true])
  totalRows.forEach(([label, value, strong]) => {
    if (strong) {
      doc.rect(totalsX, y - 3, 240, 22).fill("#e6efe9")
      doc.font("Helvetica-Bold").fontSize(11).fillColor(BRAND)
    } else {
      doc.font("Helvetica").fontSize(9).fillColor("#111111")
    }
    doc.text(label, totalsX + 8, y + (strong ? 2 : 0), { width: 110, lineBreak: false })
    doc.text(value, totalsX + 118, y + (strong ? 2 : 0), { width: 114, align: "right", lineBreak: false })
    y += strong ? 28 : 16
  })
  doc.font("Helvetica").fontSize(8).fillColor(MUTED).text("Currency: INR. Plan price is inclusive of applicable taxes.", left, y - 20, { width: 250 })

  // Notes.
  y += 14
  doc.font("Helvetica-Bold").fontSize(8.5).fillColor("#111111").text("Notes", left, y)
  const notes = [
    isTaxInvoice
      ? "This is a computer-generated tax invoice and does not require a signature."
      : "This is a payment receipt for a subscription purchase. It is not a GST tax invoice.",
    "This document reflects the captured payment recorded by Land2Land and cannot be edited after it is issued.",
    company.footer_note,
  ].filter(Boolean)
  doc.font("Helvetica").fontSize(8.5).fillColor("#333333").text(notes.join("\n"), left, y + 12, { width })

  doc.end()
  return finished
}
