import { getDatabase } from "@/lib/mongodb"
import { getCurrentUser } from "@/lib/auth"
import { NextResponse } from "next/server"
import { ObjectId } from "mongodb"
import { enforceRateLimit, RATE_LIMIT_PRESETS } from "@/lib/rate-limit"
import { parseLeadUpdate } from "@/lib/lead-followups"
import type { NextRequest } from "next/server"

// GET single lead by ID (associate can only see their leads)
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser()
    if (!user || (user.user_type !== "associate" && user.user_type !== "admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const db = await getDatabase()

    let objectId: ObjectId
    try {
      objectId = new ObjectId(id)
    } catch {
      return NextResponse.json({ error: "Invalid lead ID" }, { status: 400 })
    }

    const lead = await db.collection("leads").findOne({ _id: objectId })
    
    if (!lead) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 })
    }

    const hasAccess = lead.assigned_to === String(user._id) || lead.property_owner_id === String(user._id)
    if (!hasAccess && user.user_type !== "admin") {
      return NextResponse.json({ error: "Unauthorized - Lead not accessible" }, { status: 403 })
    }

    let property = null
    if (lead.property_id) {
      try {
        property = await db.collection("listings").findOne({ 
          _id: new ObjectId(lead.property_id) 
        })
        if (property) {
          property = { ...property, _id: property._id.toString() }
        }
      } catch {
        // Invalid property ID
      }
    }

    return NextResponse.json({
      ...lead,
      _id: lead._id.toString(),
      property,
    })
  } catch (error) {
    console.error("[v0] Error fetching lead:", error)
    return NextResponse.json({ error: "Failed to fetch lead" }, { status: 500 })
  }
}

// PUT update lead
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser()
    if (!user || (user.user_type !== "associate" && user.user_type !== "admin")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const limited = await enforceRateLimit(request, RATE_LIMIT_PRESETS.leadUpdate, { identifier: String(user._id) })
    if (limited) return limited

    const { id } = await params

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 })
    }

    const parsed = parseLeadUpdate(body)
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 })
    }

    const db = await getDatabase()

    let objectId: ObjectId
    try {
      objectId = new ObjectId(id)
    } catch {
      return NextResponse.json({ error: "Invalid lead ID" }, { status: 400 })
    }

    const lead = await db.collection("leads").findOne({ _id: objectId })
    if (!lead) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 })
    }

    const hasAccess = lead.assigned_to === String(user._id) || lead.property_owner_id === String(user._id)
    if (!hasAccess && user.user_type !== "admin") {
      return NextResponse.json({ error: "Unauthorized - Lead not accessible" }, { status: 403 })
    }

    const now = new Date()
    const set: Record<string, unknown> = { ...parsed.set, updated_at: now }

    // Moving a lead to a closed status clears its pending follow-up so it stops appearing in reminders.
    if ((set.status === "converted" || set.status === "lost") && set.next_follow_up === undefined) {
      set.next_follow_up = null
    }

    const updateDoc: Record<string, unknown> = { $set: set }
    if (parsed.note) {
      updateDoc.$push = {
        notes: {
          content: parsed.note,
          created_by: String(user._id),
          created_by_type: user.user_type === "admin" ? "admin" : "associate",
          created_by_name: user.username,
          created_at: now,
        },
      }
    }

    const result = await db.collection("leads").updateOne({ _id: objectId }, updateDoc)

    if (result.matchedCount === 0) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 })
    }

    return NextResponse.json({ success: true, message: "Lead updated successfully" })
  } catch (error) {
    console.error("[v0] Error updating lead:", error)
    return NextResponse.json({ error: "Failed to update lead" }, { status: 500 })
  }
}
