import { NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { getDatabase } from "@/lib/mongodb"

export const dynamic = "force-dynamic"

export async function GET() {
  const user = await getCurrentUser()
  if (!user || user.user_type !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const db = await getDatabase()
    const [properties, users, leads, newLeads] = await Promise.all([
      db.collection("listings").estimatedDocumentCount(),
      db.collection("users").estimatedDocumentCount(),
      db.collection("leads").estimatedDocumentCount(),
      db.collection("leads").countDocuments({ status: "new" }),
    ])
    return NextResponse.json({ properties, users, leads, newLeads })
  } catch {
    return NextResponse.json({ error: "Failed to load dashboard." }, { status: 500 })
  }
}
