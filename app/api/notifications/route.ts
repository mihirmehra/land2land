import { getCurrentUser } from "@/lib/auth"
import { getDatabase } from "@/lib/mongodb"
import { ensureNotificationIndexes, getNotificationCollection } from "@/lib/notifications"
import { getSafeInternalHref } from "@/lib/safe-internal-href"
import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

export const dynamic = "force-dynamic"
export const revalidate = 0

const noStoreHeaders = { "Cache-Control": "private, no-store, max-age=0", Vary: "Cookie" }

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: noStoreHeaders })

    const parsedLimit = Number.parseInt(request.nextUrl.searchParams.get("limit") || "20", 10)
    const limit = Number.isFinite(parsedLimit) ? Math.min(50, Math.max(1, parsedLimit)) : 20
    const userId = user._id.toString()
    const db = await getDatabase()
    await ensureNotificationIndexes(db)
    const collection = getNotificationCollection(db)

    const [documents, unreadCount] = await Promise.all([
      collection.find({ user_id: userId }).sort({ created_at: -1, _id: -1 }).limit(limit).toArray(),
      collection.countDocuments({ user_id: userId, read_at: null }),
    ])

    return NextResponse.json(
      {
        notifications: documents.map((item) => ({
          _id: String(item._id),
          type: item.type,
          title: item.title,
          description: item.description,
          href: getSafeInternalHref(item.href),
          created_at: item.created_at instanceof Date ? item.created_at.toISOString() : item.created_at,
          read_at: item.read_at instanceof Date ? item.read_at.toISOString() : item.read_at,
        })),
        unreadCount,
      },
      { headers: noStoreHeaders },
    )
  } catch (error) {
    console.error("[v0] Error fetching notifications:", error)
    return NextResponse.json({ error: "Failed to fetch notifications" }, { status: 500, headers: noStoreHeaders })
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await getCurrentUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: noStoreHeaders })

    const body = await request.json().catch(() => null)
    if (body?.markAllRead !== true) {
      return NextResponse.json({ error: "Invalid notification action" }, { status: 400, headers: noStoreHeaders })
    }

    const db = await getDatabase()
    await ensureNotificationIndexes(db)
    const result = await getNotificationCollection(db).updateMany(
      { user_id: user._id.toString(), read_at: null },
      { $set: { read_at: new Date() } },
    )

    return NextResponse.json({ success: true, modifiedCount: result.modifiedCount, unreadCount: 0 }, { headers: noStoreHeaders })
  } catch (error) {
    console.error("[v0] Error marking notifications read:", error)
    return NextResponse.json({ error: "Failed to update notifications" }, { status: 500, headers: noStoreHeaders })
  }
}
