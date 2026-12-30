import { getDatabase } from "@/lib/mongodb"
import { sanitizePublicListing } from "@/lib/land-records"
import { type NextRequest, NextResponse } from "next/server"
import { ObjectId } from "mongodb"

// Disable caching for this route to ensure fresh data
export const dynamic = "force-dynamic"
export const revalidate = 0

export async function GET(req: NextRequest) {
  try {
    const db = await getDatabase()
    const searchParams = req.nextUrl.searchParams

    const page = Number.parseInt(searchParams.get("page") || "1")
    const limit = Number.parseInt(searchParams.get("limit") || "12")
    const skip = (page - 1) * limit

    // Build the query
    const query: any = {}
    const andConditions: any[] = []

    // Status filter - active or available
    andConditions.push({
      $or: [{ status: "active" }, { status: "available" }, { status: { $exists: false } }]
    })

    // Moderation filter - only approved listings are public.
    // Legacy listings without a review_status are treated as approved.
    andConditions.push({
      $or: [{ review_status: "approved" }, { review_status: { $exists: false } }, { review_status: null }]
    })

    // Search query - property name, address, neighborhood, city, developer
    const search = searchParams.get("search")
    if (search) {
      andConditions.push({
        $or: [
          { property_name: { $regex: search, $options: "i" } },
          { address: { $regex: search, $options: "i" } },
          { neighborhood: { $regex: search, $options: "i" } },
          { city: { $regex: search, $options: "i" } },
          { state: { $regex: search, $options: "i" } },
          { seller_name: { $regex: search, $options: "i" } },
          { zoning: { $regex: search, $options: "i" } },
        ]
      })
    }

    // State filter
    const state = searchParams.get("state")
    if (state) {
      andConditions.push({ state: { $regex: state, $options: "i" } })
    }

    // City filter
    const city = searchParams.get("city")
    if (city) {
      andConditions.push({ city: { $regex: city, $options: "i" } })
    }

    // Location filter (searches address, neighborhood, city, area)
    const location = searchParams.get("location")
    if (location) {
      andConditions.push({
        $or: [
          { address: { $regex: location, $options: "i" } },
          { neighborhood: { $regex: location, $options: "i" } },
          { city: { $regex: location, $options: "i" } },
          { state: { $regex: location, $options: "i" } },
          { property_name: { $regex: location, $options: "i" } },
        ]
      })
    }

    // Category / Property Type filter
    const category = searchParams.get("category")
    if (category) {
      andConditions.push({
        $or: [
          { property_type: { $regex: category, $options: "i" } },
          { property_category: { $regex: category, $options: "i" } }
        ]
      })
    }

    // Property Type specific filter - supports multiple values (OR condition)
    const propertyTypes = searchParams.getAll("property_type")
    if (propertyTypes.length > 0) {
      andConditions.push({
        $or: propertyTypes.map(pt => ({ property_type: { $regex: `^${pt}$`, $options: "i" } }))
      })
    }

    // Property Category filter - supports multiple values (OR condition)
    const propertyCategories = searchParams.getAll("property_category")
    if (propertyCategories.length > 0) {
      andConditions.push({
        $or: propertyCategories.map(pc => ({ property_category: { $regex: `^${pc}$`, $options: "i" } }))
      })
    }

    // Target Segment filter - supports multiple values (OR condition)
    const targetSegments = searchParams.getAll("target_segment")
    if (targetSegments.length > 0) {
      andConditions.push({
        $or: targetSegments.map(ts => ({ target_segment: { $regex: `^${ts}$`, $options: "i" } }))
      })
    }

    // Possession Type filter - supports multiple values (OR condition)
    const possessionTypes = searchParams.getAll("possession_type")
    if (possessionTypes.length > 0) {
      andConditions.push({
        $or: possessionTypes.map(pt => ({ possession_type: { $regex: `^${pt}$`, $options: "i" } }))
      })
    }

    // Listing Type filter (builder_project, resale, rental, new)
    const listingType = searchParams.get("listing_type")
    if (listingType) {
      andConditions.push({ listing_type: listingType })
    }

    // Project Status filter (launched, under_construction, ready_to_move)
    const projectStatus = searchParams.get("project_status")
    if (projectStatus) {
      andConditions.push({ project_status: projectStatus })
    }

    // Target Segment filter (luxury, premium, mid, affordable)
    const segment = searchParams.get("segment")
    if (segment) {
      andConditions.push({ target_segment: segment })
    }

    // Price filters
    const minPrice = searchParams.get("minPrice")
    const maxPrice = searchParams.get("maxPrice")
    if (minPrice) {
      andConditions.push({ lowest_price: { $gte: Number.parseInt(minPrice) } })
    }
    if (maxPrice) {
      andConditions.push({
        $or: [
          { lowest_price: { $lte: Number.parseInt(maxPrice) } },
          { max_price: { $lte: Number.parseInt(maxPrice) } }
        ]
      })
    }

    // --- Land-specific filters ---

    // Area unit filter (acre, bigha, hectare, sqft, etc.)
    const areaUnit = searchParams.get("area_unit")
    if (areaUnit) {
      andConditions.push({ area_unit: areaUnit })
    }

    // Ownership type filter (freehold, leasehold, etc.)
    const ownershipType = searchParams.get("ownership_type")
    if (ownershipType) {
      andConditions.push({ ownership_type: ownershipType })
    }

    // Facing filter (north, south, east, west, etc.)
    const facing = searchParams.get("facing")
    if (facing) {
      andConditions.push({ facing: facing })
    }

    // Zoning filter
    const zoning = searchParams.get("zoning")
    if (zoning) {
      andConditions.push({ zoning: { $regex: zoning, $options: "i" } })
    }

    // Corner plot filter
    if (searchParams.get("corner_plot") === "true") {
      andConditions.push({ corner_plot: true })
    }

    // Road access filter
    if (searchParams.get("road_access") === "true") {
      andConditions.push({ road_access: true })
    }

    // Water availability filter
    if (searchParams.get("water_available") === "true") {
      andConditions.push({ water_available: true })
    }

    // Electricity availability filter
    if (searchParams.get("electricity_available") === "true") {
      andConditions.push({ electricity_available: true })
    }

    // Boundary wall filter
    if (searchParams.get("boundary_wall") === "true") {
      andConditions.push({ boundary_wall: true })
    }

    // Negotiable price filter
    if (searchParams.get("is_negotiable") === "true") {
      andConditions.push({ is_negotiable: true })
    }

    // RERA registered filter
    const reraRegistered = searchParams.get("rera_registered")
    if (reraRegistered === "true") {
      andConditions.push({
        $or: [
          { rera_registered: true },
          { rera_id: { $exists: true, $ne: "" } },
          { rera_no: { $exists: true, $ne: "" } }
        ]
      })
    }

    // Seller filter (supports legacy developer_id param)
    const sellerId = searchParams.get("seller_id") || searchParams.get("developer_id")
    if (sellerId) {
      try {
        andConditions.push({ seller_id: new ObjectId(sellerId) })
      } catch (e) {
        // Invalid ObjectId, skip
      }
    }

    // Seller name filter (supports legacy developer/developer_name params)
    const sellerName =
      searchParams.get("seller") ||
      searchParams.get("seller_name") ||
      searchParams.get("developer") ||
      searchParams.get("developer_name")
    if (sellerName) {
      andConditions.push({ seller_name: { $regex: sellerName, $options: "i" } })
    }

    // Featured filter
    const featured = searchParams.get("featured")
    if (featured === "true") {
      andConditions.push({ is_featured: true })
    }

    // Area filters (min/max sqft, canonical area_sqft)
    const minArea = searchParams.get("minArea")
    const maxArea = searchParams.get("maxArea")
    if (minArea) {
      andConditions.push({ area_sqft: { $gte: Number.parseInt(minArea) } })
    }
    if (maxArea) {
      andConditions.push({ area_sqft: { $lte: Number.parseInt(maxArea) } })
    }

    // Build final query
    if (andConditions.length > 0) {
      query.$and = andConditions
    }

    if (searchParams.get("groupBy") === "city") {
      const requestedLocationLimit = Number.parseInt(searchParams.get("limit") || "8", 10)
      const locationLimit = Number.isFinite(requestedLocationLimit)
        ? Math.min(12, Math.max(1, requestedLocationLimit))
        : 8
      const locations = await db.collection("listings").aggregate<{
        city: string
        state: string
        count: number
        image?: string
      }>([
        { $match: query },
        { $match: { city: { $type: "string" } } },
        { $sort: { created_at: -1, _id: -1 } },
        {
          $group: {
            _id: {
              city: { $trim: { input: "$city" } },
              state: {
                $trim: {
                  input: {
                    $convert: {
                      input: "$state",
                      to: "string",
                      onError: "",
                      onNull: "",
                    },
                  },
                },
              },
            },
            count: { $sum: 1 },
            image: {
              $first: {
                $cond: [
                  { $ne: [{ $ifNull: ["$main_thumbnail", ""] }, ""] },
                  "$main_thumbnail",
                  { $arrayElemAt: [{ $ifNull: ["$images", []] }, 0] },
                ],
              },
            },
          },
        },
        { $match: { "_id.city": { $ne: "" } } },
        { $sort: { count: -1, "_id.city": 1, "_id.state": 1 } },
        { $limit: locationLimit },
        {
          $project: {
            _id: 0,
            city: "$_id.city",
            state: "$_id.state",
            count: 1,
            image: 1,
          },
        },
      ]).toArray()

      return NextResponse.json({ locations })
    }

    // Sorting - always include _id as secondary sort to ensure consistent pagination
    const sortBy = searchParams.get("sort") || "featured"
    let sortOption: any = { is_featured: -1, created_at: -1, _id: -1 }
    
    switch (sortBy) {
      case "price_low":
        sortOption = { lowest_price: 1, _id: 1 }
        break
      case "price_high":
        sortOption = { lowest_price: -1, _id: -1 }
        break
      case "newest":
        sortOption = { created_at: -1, _id: -1 }
        break
      case "oldest":
        sortOption = { created_at: 1, _id: 1 }
        break
      case "name":
        sortOption = { property_name: 1, _id: 1 }
        break
    }

    const total = await db.collection("listings").countDocuments(query)
    const properties = await db
      .collection("listings")
      .find(query)
      .sort(sortOption)
      .skip(skip)
      .limit(limit)
      .toArray()

    // Serialize _id to string
    const serializedProperties = properties.map(p => ({
      ...sanitizePublicListing(p),
      _id: p._id.toString(),
    }))

    return NextResponse.json({
      properties: serializedProperties,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    })
  } catch (error) {
    console.error("[v0] Error fetching properties:", error)
    return NextResponse.json({ error: "Failed to fetch properties" }, { status: 500 })
  }
}
