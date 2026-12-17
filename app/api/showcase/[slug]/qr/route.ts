import { NextResponse } from "next/server"
import { getDatabase } from "@/lib/mongodb"
import { getPublicShowcase } from "@/lib/digital-showcases"

export const dynamic = "force-dynamic"
export const revalidate = 0

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const db = await getDatabase()
  const data = await getPublicShowcase(db, slug)
  if (!data || typeof data.showcase.qr_code_data_url !== "string") return NextResponse.json({ error: "Showcase not found." }, { status: 404 })
  const base64 = data.showcase.qr_code_data_url.split(",")[1]
  if (!base64) return NextResponse.json({ error: "QR code unavailable." }, { status: 404 })
  return new NextResponse(Buffer.from(base64, "base64"), { headers: { "Content-Type": "image/png", "Content-Disposition": `attachment; filename="land2land-showcase-${slug}-qr.png"`, "Cache-Control": "no-store" } })
}
