import { NextRequest, NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { requireAdminApi } from "@/lib/api-auth"
import {
  parseHeadTagDescription,
  parseHeadTagType,
  validateHeadTagMarkup,
} from "@/lib/head-tag-validation"
import { recordHeadTagActivity } from "@/lib/head-tag-activity"

const NO_STORE = { "Cache-Control": "no-store" }

export async function GET() {
  const auth = await requireAdminApi()
  if (!auth.ok) return auth.response

  try {
    const db = await connectDB()
    const tags = await db.collection("head_tags").find({}).sort({ created_at: -1 }).toArray()

    const serialized = tags.map((tag) => {
      const check = validateHeadTagMarkup(tag.tag_content, "lenient")
      return {
        ...tag,
        _id: tag._id.toString(),
        // Tags that fail the render-time check are never served to visitors; surface that to the admin.
        render_blocked: !check.ok,
        validation_error: check.ok ? null : check.error,
      }
    })

    return NextResponse.json(serialized, { headers: NO_STORE })
  } catch (error) {
    console.error("Error fetching head tags:", error)
    return NextResponse.json({ error: "Failed to fetch head tags" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi()
  if (!auth.ok) return auth.response

  let body: Record<string, unknown>
  try {
    const parsed = await request.json()
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an object")
    body = parsed as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 })
  }

  const markup = validateHeadTagMarkup(body.tag_content, "strict")
  if (!markup.ok) return NextResponse.json({ error: markup.error }, { status: 400 })

  const tagType = parseHeadTagType(body.tag_type)
  if (!tagType) return NextResponse.json({ error: "Invalid tag type" }, { status: 400 })

  const description = parseHeadTagDescription(body.description)
  if (description === null) return NextResponse.json({ error: "Description is too long" }, { status: 400 })

  if (body.is_active !== undefined && typeof body.is_active !== "boolean") {
    return NextResponse.json({ error: "is_active must be true or false" }, { status: 400 })
  }

  try {
    const db = await connectDB()
    const existing = await db.collection("head_tags").findOne({ tag_content: markup.normalized })
    if (existing) return NextResponse.json({ error: "This tag already exists" }, { status: 400 })

    const now = new Date()
    const newTag = {
      tag_content: markup.normalized,
      tag_type: tagType,
      description,
      is_active: body.is_active !== false,
      created_at: now,
      updated_at: now,
    }
    const result = await db.collection("head_tags").insertOne(newTag)

    await recordHeadTagActivity(db, {
      actorId: auth.user._id,
      action: "head_tag.created",
      targetId: result.insertedId.toString(),
      after: { tag_type: newTag.tag_type, is_active: newTag.is_active, description: newTag.description },
    })

    return NextResponse.json({ ...newTag, _id: result.insertedId.toString() }, { status: 201, headers: NO_STORE })
  } catch (error) {
    console.error("Error creating head tag:", error)
    return NextResponse.json({ error: "Failed to create head tag" }, { status: 500 })
  }
}
