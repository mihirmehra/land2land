import { getDatabase } from "@/lib/mongodb"
import { requireAdminApi } from "@/lib/api-auth"
import { getCurrentUser } from "@/lib/auth"
import { NextResponse } from "next/server"

export async function GET() {
  try {
    const auth = await requireAdminApi("properties.review")
    if (!auth.ok) return auth.response
    const user = auth.user

    const db = await getDatabase()
    const reviews = await db.collection("reviews").find({}).sort({ created_at: -1 }).toArray()

    return NextResponse.json(reviews)
  } catch (error) {
    console.error("[v0] Error fetching reviews:", error)
    return NextResponse.json({ error: "Failed to fetch reviews" }, { status: 500 })
  }
}
