import { NextRequest, NextResponse } from "next/server"
import { ObjectId } from "mongodb"
import { connectDB } from "@/lib/mongodb"
import { requireAdminApi } from "@/lib/api-auth"
import {
  parseHeadTagDescription,
  parseHeadTagType,
  validateHeadTagMarkup,
} from "@/lib/head-tag-validation"
import { recordHeadTagActivity } from "@/lib/head-tag-activity"

type RouteContext = { params: Promise<{ id: string }> }

const NO_STORE = { "Cache-Control": "no-store" }

export async function GET(_request: NextRequest, { params }: RouteContext) {
  const auth = await requireAdminApi()
  if (!auth.ok) return auth.response

  const { id } = await params
  if (!ObjectId.isValid(id)) return NextResponse.json({ error: "Invalid ID" }, { status: 400 })

  try {
    const db = await connectDB()
    const tag = await db.collection("head_tags").findOne({ _id: new ObjectId(id) })
    if (!tag) return NextResponse.json({ error: "Head tag not found" }, { status: 404 })
    return NextResponse.json({ ...tag, _id: tag._id.toString() }, { headers: NO_STORE })
  } catch (error) {
    console.error("Error fetching head tag:", error)
    return NextResponse.json({ error: "Failed to fetch head tag" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest, { params }: RouteContext) {
  const auth = await requireAdminApi()
  if (!auth.ok) return auth.response

  const { id } = await params
  if (!ObjectId.isValid(id)) return NextResponse.json({ error: "Invalid ID" }, { status: 400 })

  let body: Record<string, unknown>
  try {
    const parsed = await request.json()
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an object")
    body = parsed as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 })
  }

  const updates: Record<string, unknown> = {}

  if (body.tag_content !== undefined) {
    const markup = validateHeadTagMarkup(body.tag_content, "strict")
    if (!markup.ok) return NextResponse.json({ error: markup.error }, { status: 400 })
    updates.tag_content = markup.normalized
  }
  if (body.tag_type !== undefined) {
    const tagType = parseHeadTagType(body.tag_type)
    if (!tagType) return NextResponse.json({ error: "Invalid tag type" }, { status: 400 })
    updates.tag_type = tagType
  }
  if (body.description !== undefined) {
    const description = parseHeadTagDescription(body.description)
    if (description === null) return NextResponse.json({ error: "Description is too long" }, { status: 400 })
    updates.description = description
  }
  if (body.is_active !== undefined) {
    if (typeof body.is_active !== "boolean") {
      return NextResponse.json({ error: "is_active must be true or false" }, { status: 400 })
    }
    updates.is_active = body.is_active
  }
  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "No valid fields to update" }, { status: 400 })
  }

  try {
    const db = await connectDB()
    const before = await db.collection("head_tags").findOne({ _id: new ObjectId(id) })
    if (!before) return NextResponse.json({ error: "Head tag not found" }, { status: 404 })

    await db.collection("head_tags").updateOne({ _id: before._id }, { $set: { ...updates, updated_at: new Date() } })

    await recordHeadTagActivity(db, {
      actorId: auth.user._id,
      action: "head_tag.updated",
      targetId: id,
      before: { tag_type: before.tag_type, is_active: before.is_active, description: before.description },
      after: {
        tag_type: updates.tag_type ?? before.tag_type,
        is_active: updates.is_active ?? before.is_active,
        description: updates.description ?? before.description,
        content_changed: updates.tag_content !== undefined && updates.tag_content !== before.tag_content,
      },
    })

    return NextResponse.json({ success: true, message: "Head tag updated" }, { headers: NO_STORE })
  } catch (error) {
    console.error("Error updating head tag:", error)
    return NextResponse.json({ error: "Failed to update head tag" }, { status: 500 })
  }
}

export async function DELETE(_request: NextRequest, { params }: RouteContext) {
  const auth = await requireAdminApi()
  if (!auth.ok) return auth.response

  const { id } = await params
  if (!ObjectId.isValid(id)) return NextResponse.json({ error: "Invalid ID" }, { status: 400 })

  try {
    const db = await connectDB()
    const removed = await db.collection("head_tags").findOneAndDelete({ _id: new ObjectId(id) })
    if (!removed) return NextResponse.json({ error: "Head tag not found" }, { status: 404 })

    await recordHeadTagActivity(db, {
      actorId: auth.user._id,
      action: "head_tag.deleted",
      targetId: id,
      before: { tag_type: removed.tag_type, is_active: removed.is_active, description: removed.description },
    })

    return NextResponse.json({ success: true, message: "Head tag deleted" }, { headers: NO_STORE })
  } catch (error) {
    console.error("Error deleting head tag:", error)
    return NextResponse.json({ error: "Failed to delete head tag" }, { status: 500 })
  }
}
