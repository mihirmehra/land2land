import { getDatabase } from "@/lib/mongodb"
import { getCurrentUser } from "@/lib/auth"
import { ObjectId } from "mongodb"
import { type NextRequest, NextResponse } from "next/server"
import { AgentSubscriptionError, removeListingWithQuotaRefund, parseObjectId } from "@/lib/agent-subscriptions"
import { validatePropertyRequiredFields } from "@/lib/property-validation"
import { createUserNotification } from "@/lib/notifications"

// Disable caching for this route
export const dynamic = "force-dynamic"
export const revalidate = 0

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    // In Next.js 15+, params is a Promise and must be awaited
    const { id } = await params
    
    const user = await getCurrentUser()
    
    if (!user || user.user_type !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const db = await getDatabase()
    
    let property
    try {
      const objectId = new ObjectId(id)
      property = await db.collection("listings").findOne({ _id: objectId })
      
      if (property) {
        // Convert _id to string for consistent handling
        property = {
          ...property,
          _id: property._id.toString(),
        }
      }
    } catch (e) {
      console.error("[v0] Invalid ObjectId format:", id, e)
      property = null
    }

    if (!property) {
      return NextResponse.json({ error: "Property not found" }, { status: 404 })
    }

    // Debug: Log image fields being retrieved
    const propertyData = property as any
    console.log("[v0] API GET - Image fields retrieved:", {
      main_thumbnail: propertyData.main_thumbnail,
      main_banner: propertyData.main_banner,
      multiple_images: propertyData.multiple_images,
      floor_plans: propertyData.floor_plans,
      master_plan: propertyData.master_plan,
    })
    
    // Debug: Log SEO fields being retrieved
    console.log("[v0] API GET - SEO fields retrieved:", {
      meta_title: propertyData.meta_title,
      meta_description: propertyData.meta_description,
      meta_keywords: propertyData.meta_keywords,
    })

    return NextResponse.json(property)
  } catch (error) {
    console.error("[v0] Error fetching property:", error)
    return NextResponse.json({ error: "Failed to fetch property", details: String(error) }, { status: 500 })
  }
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    // In Next.js 15+, params is a Promise and must be awaited
    const { id } = await params
    
    const user = await getCurrentUser()
    if (!user || user.user_type !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    // Validate ID format
    let objectId: ObjectId
    try {
      objectId = new ObjectId(id)
    } catch (e) {
      return NextResponse.json({ error: "Invalid property ID format" }, { status: 400 })
    }

    const db = await getDatabase()
    
    let body: Record<string, any>
    try {
      body = await req.json()
    } catch (e) {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 })
    }

    // Keep moderation and quota state on the dedicated review/quota workflow.
    const currentProperty = await db.collection("listings").findOne({ _id: objectId })
    if (!currentProperty) return NextResponse.json({ error: "Property not found" }, { status: 404 })
    const validationError = validatePropertyRequiredFields(body, currentProperty)
    if (validationError) return NextResponse.json(validationError, { status: 400 })
    if (Object.prototype.hasOwnProperty.call(body, "property_name")) body.property_name = body.property_name.trim()
    if (Object.prototype.hasOwnProperty.call(body, "lowest_price")) body.lowest_price = Number(body.lowest_price)
    if (body.review_status !== undefined && body.review_status !== currentProperty.review_status) {
      return NextResponse.json({ error: "Use the review queue to approve or reject a listing." }, { status: 409 })
    }
    if (body.associate !== undefined && String(body.associate || "") !== String(currentProperty.associate || "")) {
      return NextResponse.json({ error: "Agent ownership cannot be changed from the property editor." }, { status: 409 })
    }
    delete body._id
    delete body.review_status
    delete body.review_notes
    delete body.reviewed_at
    delete body.reviewed_by
    delete body.quota_consumed
    delete body.quota_source
    delete body.quota_subscription_id
    delete body.quota_credit_lot_id
    delete body.quota_cycle
    delete body.quota_refunded_at
    delete body.associate

    // Generate slug from property name if not provided or if property name changed
    let slug = body.slug
    if (!slug && body.property_name) {
      slug = body.property_name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "")
      
      // Ensure unique slug (excluding current property)
      let counter = 1
      let uniqueSlug = slug
      while (await db.collection("listings").findOne({ slug: uniqueSlug, _id: { $ne: objectId } })) {
        uniqueSlug = `${slug}-${counter}`
        counter++
      }
      slug = uniqueSlug
    }

    // Debug: Log image fields being saved
    console.log("[v0] API PUT - Image fields being saved:", {
      main_thumbnail: body.main_thumbnail,
      main_banner: body.main_banner,
      multiple_images: body.multiple_images,
      floor_plans: body.floor_plans,
      master_plan: body.master_plan,
    })
    
    // Debug: Log SEO fields being saved
    console.log("[v0] API PUT - SEO fields being saved:", {
      meta_title: body.meta_title,
      meta_description: body.meta_description,
      meta_keywords: body.meta_keywords,
    })
    
    // Build the update object
    const updateData = {
      ...body,
      slug,
      updated_at: new Date(),
    }

    const result = await db.collection("listings").updateOne(
      { _id: objectId },
      { $set: updateData }
    )

    if (result.matchedCount === 0) {
      return NextResponse.json({ error: "Property not found" }, { status: 404 })
    }

    if (body.status !== undefined && body.status !== currentProperty.status && currentProperty.associate) {
      const ownerId = String(currentProperty.associate)
      const owner = ObjectId.isValid(ownerId)
        ? await db.collection("users").findOne({ _id: new ObjectId(ownerId) }, { projection: { user_type: 1 } })
        : null
      if (owner?.user_type === "associate") {
        try {
          await createUserNotification(db, ownerId, {
            eventId: `${id}:${String(currentProperty.updated_at || "legacy")}:${String(body.status)}`,
            type: "listing_status_updated",
            title: "Listing status updated",
            description: `${currentProperty.property_name || "Your listing"} is now marked ${String(body.status)}.`,
            href: `/associate/properties/${id}/edit`,
          })
        } catch (notificationError) {
          console.error("[v0] Could not create listing status notification:", notificationError)
        }
      }
    }

    const updatedProperty = await db.collection("listings").findOne({ _id: objectId })
    
    // Convert _id to string for consistent frontend handling
    const serializedProperty = updatedProperty ? {
      ...updatedProperty,
      _id: updatedProperty._id.toString(),
    } : null
    
    return NextResponse.json({ success: true, property: serializedProperty, slug })
  } catch (error) {
    console.error("[v0] Error updating property:", error)
    return NextResponse.json({ 
      error: "Failed to update property", 
      details: error instanceof Error ? error.message : String(error) 
    }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    // In Next.js 15+, params is a Promise and must be awaited
    const { id } = await params
    
    const user = await getCurrentUser()
    
    if (!user || user.user_type !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    await removeListingWithQuotaRefund({
      listingId: id,
      actorId: parseObjectId(user._id, "admin ID"),
      reason: "Admin deleted published listing",
    })
    return NextResponse.json({ success: true })
  } catch (error) {
    if (error instanceof AgentSubscriptionError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
    }
    console.error("[v0] Error deleting property:", error)
    return NextResponse.json({ error: "Failed to delete property" }, { status: 500 })
  }
}
