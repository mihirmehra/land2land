import { NextResponse } from "next/server"
import { requireAdminApi } from "@/lib/api-auth"
import { getCurrentUser } from "@/lib/auth"
import { getDatabase } from "@/lib/mongodb"

export const dynamic = "force-dynamic"

export async function GET() {
  const auth = await requireAdminApi()
    if (!auth.ok) return auth.response
    const user = auth.user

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
