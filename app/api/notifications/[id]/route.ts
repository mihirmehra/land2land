import { getCurrentUser } from "@/lib/auth"
import { getDatabase } from "@/lib/mongodb"
import { ensureNotificationIndexes, getNotificationCollection } from "@/lib/notifications"
import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

export const dynamic = "force-dynamic"
export const revalidate = 0

const noStoreHeaders = { "Cache-Control": "private, no-store, max-age=0", Vary: "Cookie" }

export async function PATCH(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getCurrentUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: noStoreHeaders })

    const { id } = await params
    if (!id || id.length > 512) {
      return NextResponse.json({ error: "Invalid notification ID" }, { status: 400, headers: noStoreHeaders })
    }

    const db = await getDatabase()
    await ensureNotificationIndexes(db)
    const collection = getNotificationCollection(db)
    const ownerFilter = { _id: id, user_id: user._id.toString() }
    const result = await collection.updateOne(
      { ...ownerFilter, read_at: null },
      { $set: { read_at: new Date() } },
    )

    if (!result.matchedCount) {
      const existing = await collection.findOne(ownerFilter, { projection: { _id: 1 } })
      if (!existing) return NextResponse.json({ error: "Notification not found" }, { status: 404, headers: noStoreHeaders })
    }

    const unreadCount = await collection.countDocuments({ user_id: user._id.toString(), read_at: null })
    return NextResponse.json({ success: true, unreadCount }, { headers: noStoreHeaders })
  } catch (error) {
    console.error("[v0] Error marking notification read:", error)
    return NextResponse.json({ error: "Failed to update notification" }, { status: 500, headers: noStoreHeaders })
  }
}
