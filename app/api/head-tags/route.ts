import { NextResponse } from "next/server"
import { connectDB } from "@/lib/mongodb"
import { isHeadTagSafeToRender } from "@/lib/head-tag-validation"

// Public read-only endpoint: returns only active tags, and only fields the frontend needs.
export async function GET() {
  try {
    const db = await connectDB()

    const tags = await db.collection("head_tags").find({ is_active: true }).sort({ created_at: 1 }).toArray()

    const serializedTags = tags
      .filter((tag) => isHeadTagSafeToRender(tag.tag_content))
      .map((tag) => ({
        _id: tag._id.toString(),
        tag_content: tag.tag_content,
        tag_type: tag.tag_type,
      }))

    return NextResponse.json(serializedTags)
  } catch (error) {
    console.error("Error fetching active head tags:", error)
    return NextResponse.json([])
  }
}
