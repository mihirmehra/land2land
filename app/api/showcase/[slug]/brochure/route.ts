import PDFDocument from "pdfkit"
import QRCode from "qrcode"
import { NextResponse } from "next/server"
import { getDatabase } from "@/lib/mongodb"
import { getPublicShowcase } from "@/lib/digital-showcases"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const revalidate = 0

async function fetchSafeImage(value: unknown): Promise<Buffer | null> {
  if (typeof value !== "string") return null
  try {
    const url = new URL(value)
    if (url.protocol !== "https:" || !["ik.imagekit.io", "hebbkx1anhila5yf.public.blob.vercel-storage.com"].includes(url.hostname)) return null
    const response = await fetch(url, { signal: AbortSignal.timeout(4000), redirect: "error" })
    if (!response.ok || !response.headers.get("content-type")?.startsWith("image/")) return null
    const declaredSize = Number(response.headers.get("content-length") || 0)
    if (declaredSize > 6_000_000) return null
    const buffer = Buffer.from(await response.arrayBuffer())
    return buffer.length <= 6_000_000 ? buffer : null
  } catch { return null }
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const db = await getDatabase()
  const data = await getPublicShowcase(db, slug)
  if (!data) return NextResponse.json({ error: "Showcase not found." }, { status: 404 })

  const { listing, associate } = data
  const brandName = typeof data.settings?.brand_name === "string" && data.settings.brand_name.trim() ? data.settings.brand_name.trim() : "Land2Land"
  const imageUrls = [listing.main_thumbnail, listing.main_banner, ...(Array.isArray(listing.multiple_images) ? listing.multiple_images : [])].filter((item, index, all) => typeof item === "string" && item && all.indexOf(item) === index).slice(0, 4)
  const images = (await Promise.all(imageUrls.map(fetchSafeImage))).filter((item): item is Buffer => Boolean(item))
  const url = `https://land2land.com/showcase/${slug}`
  const qr = Buffer.from((await QRCode.toDataURL(url, { margin: 1, width: 240 })).split(",")[1], "base64")
  const doc = new PDFDocument({ size: "A4", margin: 48, autoFirstPage: true, info: { Title: `${listing.property_name} | Land2Land`, Author: "Land2Land" } })
  const chunks: Buffer[] = []
  doc.on("data", (chunk) => chunks.push(Buffer.from(chunk)))
  const completed = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)))
    doc.on("error", reject)
  })

  doc.fillColor("#174d36").fontSize(13).font("Helvetica-Bold").text(brandName.toLocaleUpperCase(), { characterSpacing: 2 })
  doc.moveDown(0.4).fillColor("#52665a").font("Helvetica").fontSize(9).text("DIGITAL PROPERTY SHOWCASE")
  doc.moveDown(1.1).fillColor("#18221c").font("Helvetica-Bold").fontSize(26).text(listing.property_name || "Land listing", { width: 500 })
  doc.moveDown(0.4).font("Helvetica").fontSize(11).fillColor("#536057").text([listing.neighborhood, listing.city, listing.state].filter(Boolean).join(", "))
  doc.moveDown(1)
  if (images[0]) {
    try { const imageTop = doc.y; doc.image(images[0], 48, imageTop, { fit: [500, 240], align: "center", valign: "center" }); doc.y = imageTop + 255 } catch { doc.moveDown(1) }
  }
  const details = [
    ["Land area", [listing.area_value, listing.area_unit].filter(Boolean).join(" ")],
    ["Asking price", listing.lowest_price ? `₹${Number(listing.lowest_price).toLocaleString("en-IN")}${listing.max_price && listing.max_price !== listing.lowest_price ? ` – ₹${Number(listing.max_price).toLocaleString("en-IN")}` : ""}` : "Contact for price"],
    ["Property type", String(listing.property_type || "").replaceAll("_", " ")],
    ["Location", [listing.address, listing.city, listing.state, listing.postal_code].filter(Boolean).join(", ")],
  ] as const
  doc.fillColor("#174d36").font("Helvetica-Bold").fontSize(12).text("Property details")
  doc.moveDown(0.5)
  for (const [label, value] of details) {
    if (!value) continue
    doc.fillColor("#647067").font("Helvetica").fontSize(9).text(label.toUpperCase())
    doc.fillColor("#18221c").font("Helvetica-Bold").fontSize(11).text(String(value))
    doc.moveDown(0.4)
  }
  const highlights = [
    ...(Array.isArray(listing.project_highlights) ? listing.project_highlights.filter((item: unknown) => typeof item === "string") : []),
    ...(Array.isArray(listing.amenities) ? listing.amenities.filter((item: unknown) => typeof item === "string").map((item: string) => `Amenity: ${item}`) : []),
    ...(Array.isArray(listing.facilities) ? listing.facilities.filter((item: unknown) => typeof item === "string").map((item: string) => `Facility: ${item}`) : []),
  ]
  if (highlights.length) {
    doc.moveDown(0.3).fillColor("#174d36").font("Helvetica-Bold").fontSize(12).text("Highlights")
    doc.moveDown(0.4).fillColor("#303a32").font("Helvetica").fontSize(10)
    for (const item of highlights.slice(0, 8)) doc.text(`• ${item}`, { indent: 10 })
  }
  const description = listing.about_project || listing.meta_description || ""
  if (description) {
    doc.moveDown(0.8).fillColor("#174d36").font("Helvetica-Bold").fontSize(12).text("About this property")
    doc.moveDown(0.4).fillColor("#303a32").font("Helvetica").fontSize(10).text(description, { lineGap: 3 })
  }
  if (images.length > 1) {
    doc.addPage()
    doc.fillColor("#174d36").font("Helvetica-Bold").fontSize(17).text("Property gallery")
    doc.moveDown()
    for (const image of images.slice(1)) {
      try { doc.image(image, { fit: [500, 280], align: "center" }); doc.moveDown(1) } catch { }
    }
  }
  doc.addPage()
  doc.fillColor("#174d36").font("Helvetica-Bold").fontSize(18).text("Connect with your associate")
  doc.moveDown(0.5).fillColor("#18221c").font("Helvetica-Bold").fontSize(12).text(associate?.display_name || associate?.name || associate?.username || "Land2Land Associate")
  if (associate?.phone_number) doc.moveDown(0.3).font("Helvetica").fontSize(10).text(`Phone: ${associate.phone_number}`)
  if (associate?.email) doc.moveDown(0.3).text(`Email: ${associate.email}`)
  doc.moveDown(1).image(qr, { fit: [125, 125] })
  doc.moveDown(0.3).fontSize(9).fillColor("#536057").text("Scan to open this live property showcase")
  doc.moveDown(0.8).fillColor("#174d36").font("Helvetica-Bold").fontSize(10).text("land2land.com")
  doc.moveDown(0.25).fillColor("#536057").font("Helvetica").fontSize(8).text(url)
  doc.end()

  const pdf = await completed
  return new NextResponse(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${String(listing.property_name || "land2land-showcase").replace(/[^a-z0-9-]/gi, "-").slice(0, 80)}.pdf"`, "Cache-Control": "no-store" } })
}
