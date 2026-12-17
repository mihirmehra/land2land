import { getDatabase } from "@/lib/mongodb"
import { getCurrentUser } from "@/lib/auth"
import { ObjectId } from "mongodb"
import { type NextRequest, NextResponse } from "next/server"
import { validatePropertyRequiredFields } from "@/lib/property-validation"
import { AgentSubscriptionError, removeListingWithQuotaRefund, updateAssociateListingWithQuota } from "@/lib/agent-subscriptions"

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const user = await getCurrentUser()
    if (!user || (user.user_type !== "associate" && user.user_type !== "admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const db = await getDatabase()
    const property = await db.collection("listings").findOne({ _id: new ObjectId(id) })

    if (!property) {
      return NextResponse.json({ error: "Property not found" }, { status: 404 })
    }

    // Check if the property belongs to the associate (admins can access all)
    if (user.user_type === "associate" && property.associate?.toString() !== user._id?.toString()) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }

    return NextResponse.json(property)
  } catch (error) {
    console.error("[v0] Error fetching property:", error)
    return NextResponse.json({ error: "Failed to fetch property" }, { status: 500 })
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const user = await getCurrentUser()
    if (!user || (user.user_type !== "associate" && user.user_type !== "admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const db = await getDatabase()
    const body = await req.json()
    const ownershipFilter = user.user_type === "admin"
      ? { _id: new ObjectId(id) }
      : { _id: new ObjectId(id), associate: { $in: [user._id, user._id?.toString()] } }
    const existingProperty = await db.collection("listings").findOne(ownershipFilter)
    if (!existingProperty) {
      return NextResponse.json({ error: "Property not found or unauthorized" }, { status: 404 })
    }
    const validationError = validatePropertyRequiredFields(body, existingProperty)
    if (validationError) return NextResponse.json(validationError, { status: 400 })
    if (Object.prototype.hasOwnProperty.call(body, "property_name")) body.property_name = body.property_name.trim()
    if (Object.prototype.hasOwnProperty.call(body, "lowest_price")) body.lowest_price = Number(body.lowest_price)

    // Generate slug from property name if not provided
    let slug = body.slug
    if (!slug && body.property_name) {
      slug = body.property_name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "")
      
      // Ensure unique slug (excluding current property)
      let counter = 1
      let uniqueSlug = slug
      while (await db.collection("listings").findOne({ slug: uniqueSlug, _id: { $ne: new ObjectId(id) } })) {
        uniqueSlug = `${slug}-${counter}`
        counter++
      }
      slug = uniqueSlug
    }

    // When an associate edits their listing, it goes back into the review queue
    // (read-your-writes: a rejected listing can be fixed and resubmitted).
    // Admins editing keep the listing approved.
    const isAdmin = user.user_type === "admin"

    // Never let the client override moderation or ownership fields directly.
    // `associate` in particular is stored as an ObjectId; if the client echoes it
    // back as a string, it breaks owner-scoped queries and the listing would
    // disappear from the associate's dashboard after a resubmit.
    const {
      _id: _id,
      associate: _associate,
      review_status: _rs,
      review_notes: _rn,
      reviewed_at: _ra,
      reviewed_by: _rb,
      submitted_at: _sa,
      submission_count: _sc,
      created_at: _ca,
      ...safeBody
    } = body as Record<string, any>

    // Associates can only update their own listings; admins can update any.
    if (!isAdmin) {
      await updateAssociateListingWithQuota({ listingId: id, agentId: user._id, body: { ...safeBody, slug } })
      const updatedProperty = await db.collection("listings").findOne({ _id: new ObjectId(id) })
      return NextResponse.json({ success: true, property: updatedProperty })
    }

    const result = await db.collection("listings").updateOne(ownershipFilter, {
      $set: {
        ...safeBody,
        slug,
        updated_at: new Date(),
      },
    })

    if (result.matchedCount === 0) {
      return NextResponse.json({ error: "Property not found or unauthorized" }, { status: 404 })
    }

    const updatedProperty = await db.collection("listings").findOne({ _id: new ObjectId(id) })
    return NextResponse.json({ success: true, property: updatedProperty })
  } catch (error) {
    if (error instanceof AgentSubscriptionError) return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
    console.error("[v0] Error updating property:", error)
    return NextResponse.json({ error: "Failed to update property" }, { status: 500 })
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const user = await getCurrentUser()
    if (!user || (user.user_type !== "associate" && user.user_type !== "admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    await removeListingWithQuotaRefund({
      listingId: id,
      actorId: user._id,
      agentId: user.user_type === "associate" ? user._id : null,
      reason: user.user_type === "associate" ? "Agent deleted listing" : "Admin deleted listing",
    })
    return NextResponse.json({ success: true })
  } catch (error) {
    if (error instanceof AgentSubscriptionError) return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
    console.error("[v0] Error deleting property:", error)
    return NextResponse.json({ error: "Failed to delete property" }, { status: 500 })
  }
}
