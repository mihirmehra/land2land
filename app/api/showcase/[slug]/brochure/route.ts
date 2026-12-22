import fs from "node:fs"
import path from "node:path"
import PDFDocument from "pdfkit"
import QRCode from "qrcode"
import { NextResponse } from "next/server"
import { getDatabase } from "@/lib/mongodb"
import { getPublicShowcase } from "@/lib/digital-showcases"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
export const revalidate = 0

const COLORS = { forest: "#1b4d3a", ink: "#14211b", muted: "#55655c", line: "#d3dbd0", wash: "#f3f5f1", brass: "#a8782a" }
const PAGE = { width: 595.28, height: 841.89, margin: 48 }
const CONTENT_WIDTH = PAGE.width - PAGE.margin * 2

const FONT_FILES = {
  body: "Manrope-Regular.ttf",
  bodySemi: "Manrope-SemiBold.ttf",
  bodyBold: "Manrope-Bold.ttf",
  heading: "PlayfairDisplay-SemiBold.ttf",
  headingBold: "PlayfairDisplay-Bold.ttf",
} as const

// Fonts are read once per server instance; PDFKit needs embedded files, it cannot use browser fonts.
const fontCache = new Map<string, Buffer>()
function loadFont(file: string) {
  let font = fontCache.get(file)
  if (!font) {
    font = fs.readFileSync(path.join(process.cwd(), "assets", "fonts", file))
    fontCache.set(file, font)
  }
  return font
}

async function fetchSafeImage(value: unknown): Promise<Buffer | null> {
  if (typeof value !== "string") return null
  try {
    const url = new URL(value)
    if (url.protocol !== "https:" || !["ik.imagekit.io", "hebbkx1anhila5yf.public.blob.vercel-storage.com"].includes(url.hostname)) return null
    const response = await fetch(url, { signal: AbortSignal.timeout(4000), redirect: "error" })
    if (!response.ok || !response.headers.get("content-type")?.startsWith("image/")) return null
    if (Number(response.headers.get("content-length") || 0) > 6_000_000) return null
    const buffer = Buffer.from(await response.arrayBuffer())
    // PDFKit only embeds JPEG and PNG; skip anything else (for example WebP) rather than failing the whole brochure.
    const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8
    const isPng = buffer.subarray(1, 4).toString("ascii") === "PNG"
    return buffer.length <= 6_000_000 && (isJpeg || isPng) ? buffer : null
  } catch {
    return null
  }
}

const humanize = (value: unknown) => String(value ?? "").replaceAll("_", " ")
const rupees = (value: unknown) => `₹${Number(value).toLocaleString("en-IN")}`

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const db = await getDatabase()
  const data = await getPublicShowcase(db, slug)
  if (!data) return NextResponse.json({ error: "Showcase not found." }, { status: 404 })

  const { listing, showcase } = data
  const title: string = showcase.title_override || listing.property_name || "Land listing"
  const brandName = typeof data.settings?.brand_name === "string" && data.settings.brand_name.trim() ? data.settings.brand_name.trim() : "Land2Land"
  const location = [listing.neighborhood, listing.city, listing.state].filter(Boolean).join(", ")
  const area = [listing.area_value, listing.area_unit].filter(Boolean).join(" ")
  const priceText = listing.lowest_price
    ? `${rupees(listing.lowest_price)}${listing.max_price && listing.max_price !== listing.lowest_price ? `\nto ${rupees(listing.max_price)}` : ""}`
    : "Price on request"
  const description: string = showcase.description_override || listing.about_project || listing.meta_description || ""
  const highlights: string[] = [
    ...(Array.isArray(listing.project_highlights) ? listing.project_highlights : []),
    ...(Array.isArray(listing.amenities) ? listing.amenities : []),
    ...(Array.isArray(listing.facilities) ? listing.facilities : []),
  ].filter((item): item is string => typeof item === "string" && item.length > 0).slice(0, 10)

  const imageUrls = [listing.main_thumbnail, listing.main_banner, ...(Array.isArray(listing.multiple_images) ? listing.multiple_images : [])]
    .filter((item, index, all) => typeof item === "string" && item && all.indexOf(item) === index)
    .slice(0, 5)
  const images = (await Promise.all(imageUrls.map(fetchSafeImage))).filter((item): item is Buffer => Boolean(item))
  const showcaseUrl = `https://land2land.com/showcase/${showcase.slug || slug}`
  const qr = Buffer.from((await QRCode.toDataURL(showcaseUrl, { margin: 1, width: 360, color: { dark: COLORS.forest, light: "#ffffff" } })).split(",")[1], "base64")

  const doc = new PDFDocument({
    size: "A4",
    margin: PAGE.margin,
    autoFirstPage: true,
    info: { Title: `${title} | ${brandName}`, Author: brandName, Subject: "Digital property showcase" },
  })
  const chunks: Buffer[] = []
  doc.on("data", (chunk) => chunks.push(Buffer.from(chunk)))
  const completed = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)))
    doc.on("error", reject)
  })
  for (const [name, file] of Object.entries(FONT_FILES)) doc.registerFont(name, loadFont(file))

  const drawImage = (image: Buffer, x: number, y: number, width: number, height: number) => {
    try {
      doc.save().roundedRect(x, y, width, height, 6).clip()
      doc.image(image, x, y, { cover: [width, height], align: "center", valign: "center" })
      doc.restore()
    } catch {
      doc.restore()
      doc.save().roundedRect(x, y, width, height, 6).fill(COLORS.wash).restore()
    }
  }
  const sectionTitle = (text: string) => {
    ensureSpace(60)
    doc.font("heading").fontSize(16).fillColor(COLORS.forest).text(text, PAGE.margin, doc.y, { width: CONTENT_WIDTH })
    doc.moveTo(PAGE.margin, doc.y + 4).lineTo(PAGE.margin + 36, doc.y + 4).lineWidth(2).strokeColor(COLORS.brass).stroke()
    doc.y += 14
  }
  const footer = () => {
    // Text drawn inside the bottom margin makes PDFKit add a blank page, so lift the margin while writing it.
    const bottomMargin = doc.page.margins.bottom
    doc.page.margins.bottom = 0
    doc.font("body").fontSize(8).fillColor(COLORS.muted)
    doc.text(`${brandName}  |  ${showcaseUrl}`, PAGE.margin, PAGE.height - 34, { width: CONTENT_WIDTH, align: "center", lineBreak: false })
    doc.page.margins.bottom = bottomMargin
  }
  const newPage = () => {
    footer()
    doc.addPage()
    doc.y = PAGE.margin
  }
  function ensureSpace(height: number) {
    if (doc.y + height > PAGE.height - 60) newPage()
  }

  // Cover
  doc.rect(0, 0, PAGE.width, 64).fill(COLORS.forest)
  doc.font("headingBold").fontSize(18).fillColor("#ffffff").text(brandName, PAGE.margin, 22, { lineBreak: false })
  doc.font("bodySemi").fontSize(8).fillColor("#cfe0d6").text("DIGITAL PROPERTY SHOWCASE", PAGE.margin, 27, { width: CONTENT_WIDTH, align: "right", characterSpacing: 1.5, lineBreak: false })
  if (images[0]) drawImage(images[0], PAGE.margin, 88, CONTENT_WIDTH, 300)
  else doc.save().roundedRect(PAGE.margin, 88, CONTENT_WIDTH, 300, 6).fill(COLORS.wash).restore()

  doc.font("headingBold").fontSize(27).fillColor(COLORS.ink).text(title, PAGE.margin, 414, { width: CONTENT_WIDTH, lineGap: 2 })
  if (location) doc.moveDown(0.3).font("body").fontSize(12).fillColor(COLORS.muted).text(location, { width: CONTENT_WIDTH })

  // Key facts, rendered as a four-column band
  const facts: Array<[string, string]> = [
    ["ASKING PRICE", priceText],
    ["LAND AREA", area || "Not provided"],
    ["PROPERTY TYPE", humanize(listing.property_type) || "Land"],
    ["STATUS", listing.review_status === "approved" ? "Verified listing" : "Listed"],
  ]
  const bandTop = Math.max(doc.y + 22, 540)
  const cellWidth = CONTENT_WIDTH / facts.length
  doc.save().roundedRect(PAGE.margin, bandTop, CONTENT_WIDTH, 70, 6).fill(COLORS.wash).restore()
  facts.forEach(([label, value], index) => {
    const x = PAGE.margin + index * cellWidth + 14
    doc.font("bodySemi").fontSize(7).fillColor(COLORS.muted).text(label, x, bandTop + 16, { width: cellWidth - 22, characterSpacing: 1, lineBreak: false })
    doc.font("bodyBold").fontSize(10.5).fillColor(COLORS.forest).text(value, x, bandTop + 30, { width: cellWidth - 22, height: 36, ellipsis: true })
  })
  doc.y = bandTop + 70
  if (description) {
    doc.font("body").fontSize(10.5).fillColor(COLORS.ink).text(description.length > 420 ? `${description.slice(0, 417).trimEnd()}...` : description, PAGE.margin, bandTop + 92, { width: CONTENT_WIDTH, lineGap: 3, height: 130, ellipsis: true })
  }
  newPage()

  // Details and highlights
  sectionTitle("Property details")
  const details: Array<[string, unknown]> = [
    ["Property type", humanize(listing.property_type)],
    ["Land area", area],
    ["Location", [listing.address, location, listing.postal_code].filter(Boolean).join(", ")],
    ["Zoning", humanize(listing.zoning)],
    ["Ownership", humanize(listing.ownership_type)],
    ["Facing", humanize(listing.facing)],
    ["Road access", listing.road_access === true ? "Available" : listing.road_access === false ? "Not available" : ""],
    ["Water", listing.water_available === true ? "Available" : listing.water_available === false ? "Not available" : ""],
    ["Electricity", listing.electricity_available === true ? "Available" : listing.electricity_available === false ? "Not available" : ""],
  ]
  for (const [label, value] of details) {
    if (!value) continue
    ensureSpace(34)
    const rowTop = doc.y
    doc.font("body").fontSize(9.5).fillColor(COLORS.muted).text(label, PAGE.margin, rowTop + 2, { width: 120 })
    doc.font("bodySemi").fontSize(10.5).fillColor(COLORS.ink).text(String(value), PAGE.margin + 130, rowTop, { width: CONTENT_WIDTH - 130 })
    const rowBottom = Math.max(doc.y, rowTop + 16) + 7
    doc.moveTo(PAGE.margin, rowBottom - 3).lineTo(PAGE.margin + CONTENT_WIDTH, rowBottom - 3).lineWidth(0.5).strokeColor(COLORS.line).stroke()
    doc.y = rowBottom
  }
  if (highlights.length) {
    doc.y += 12
    sectionTitle("Highlights")
    for (const item of highlights) {
      ensureSpace(28)
      const top = doc.y
      doc.circle(PAGE.margin + 4, top + 6, 2.5).fill(COLORS.brass)
      doc.font("body").fontSize(10.5).fillColor(COLORS.ink).text(item, PAGE.margin + 18, top, { width: CONTENT_WIDTH - 18, lineGap: 2 })
      doc.y += 5
    }
  }
  if (description.length > 420) {
    doc.y += 12
    sectionTitle("About this property")
    doc.font("body").fontSize(10.5).fillColor(COLORS.ink).text(description, PAGE.margin, doc.y, { width: CONTENT_WIDTH, lineGap: 3 })
  }

  // Gallery
  if (images.length > 1) {
    newPage()
    sectionTitle("Property gallery")
    const gap = 12
    const tileWidth = (CONTENT_WIDTH - gap) / 2
    const tileHeight = 190
    const gallery = images.slice(1, 5)
    gallery.forEach((image, index) => {
      const column = index % 2
      const row = Math.floor(index / 2)
      drawImage(image, PAGE.margin + column * (tileWidth + gap), doc.y + row * (tileHeight + gap), tileWidth, tileHeight)
    })
    doc.y += Math.ceil(gallery.length / 2) * (tileHeight + gap)
  }

  // Closing page: enquiry call to action, no personal contact details
  newPage()
  doc.rect(0, 0, PAGE.width, 64).fill(COLORS.forest)
  doc.font("headingBold").fontSize(18).fillColor("#ffffff").text(brandName, PAGE.margin, 22, { lineBreak: false })
  doc.font("headingBold").fontSize(26).fillColor(COLORS.ink).text("Interested in this property?", PAGE.margin, 130, { width: CONTENT_WIDTH })
  doc.moveDown(0.6).font("body").fontSize(12).fillColor(COLORS.muted).text("Scan the code or visit the link to view the live showcase, see every photo and send a verified enquiry. The property team will contact you directly.", { width: 420, lineGap: 4 })
  const qrTop = doc.y + 30
  doc.save().roundedRect(PAGE.margin, qrTop, 200, 200, 8).fill("#ffffff").lineWidth(1).strokeColor(COLORS.line).stroke().restore()
  doc.image(qr, PAGE.margin + 12, qrTop + 12, { fit: [176, 176] })
  doc.font("bodyBold").fontSize(11).fillColor(COLORS.forest).text("Open the live showcase", PAGE.margin + 224, qrTop + 40, { width: CONTENT_WIDTH - 224 })
  doc.moveDown(0.4).font("body").fontSize(9.5).fillColor(COLORS.muted).text(showcaseUrl, { width: CONTENT_WIDTH - 224, link: showcaseUrl, underline: true })
  doc.moveDown(1.2).font("body").fontSize(9).fillColor(COLORS.muted).text("Details are shared by the property owner. Please verify documents and site conditions before any transaction.", { width: CONTENT_WIDTH - 224, lineGap: 3 })
  footer()
  doc.end()

  const pdf = await completed
  const filename = String(listing.property_name || "land2land-showcase").replace(/[^a-z0-9-]/gi, "-").slice(0, 80)
  const disposition = new URL(request.url).searchParams.get("inline") === "1" ? "inline" : "attachment"
  return new NextResponse(new Uint8Array(pdf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `${disposition}; filename="${filename}.pdf"`, "Cache-Control": "no-store" },
  })
}
