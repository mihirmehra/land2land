import { NextResponse, type NextRequest } from "next/server"
import { ObjectId } from "mongodb"
import { getCurrentUser } from "@/lib/auth"
import { getDatabase } from "@/lib/mongodb"

export const dynamic = "force-dynamic"

export async function GET() {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const db = await getDatabase()
  const record = await db
    .collection("users")
    .findOne({ _id: new ObjectId(user._id) } as never, { projection: { notification_preferences: 1 } })
  const prefs = (record as { notification_preferences?: { push?: boolean } } | null)?.notification_preferences
  return NextResponse.json({ push: prefs?.push !== false })
}

export async function PUT(request: NextRequest) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const body = await request.json().catch(() => null)
  if (!body || typeof body.push !== "boolean") {
    return NextResponse.json({ error: "push must be true or false" }, { status: 400 })
  }

  const db = await getDatabase()
  await db
    .collection("users")
    .updateOne(
      { _id: new ObjectId(user._id) } as never,
      { $set: { "notification_preferences.push": body.push, updated_at: new Date() } },
    )
  return NextResponse.json({ push: body.push })
}
