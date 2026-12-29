import { getDatabase } from "@/lib/mongodb"
import { requireAdminApi } from "@/lib/api-auth"
import { getCurrentUser } from "@/lib/auth"
import { NextResponse } from "next/server"

export async function GET() {
  try {
    const auth = await requireAdminApi("help.manage")
    if (!auth.ok) return auth.response
    const user = auth.user

    const db = await getDatabase()
    const tickets = await db.collection("tickets").find({}).sort({ created_at: -1 }).toArray()

    return NextResponse.json(tickets)
  } catch (error) {
    console.error("[v0] Error fetching tickets:", error)
    return NextResponse.json({ error: "Failed to fetch tickets" }, { status: 500 })
  }
}
