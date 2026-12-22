import { randomUUID } from "node:crypto"
import { ObjectId } from "mongodb"
import { NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { connectToDatabase } from "@/lib/mongodb"
import { createUserNotification, ensureNotificationIndexes } from "@/lib/notifications"
import { ensureAgentSubscriptionIndexes, SUBSCRIPTION_COLLECTIONS } from "@/lib/agent-subscriptions"
import { getShowcaseSettings, resolveShowcaseSettings, SHOWCASE_CREDITS_PER_PAGE, SHOWCASE_LISTING_STATUSES, transactionCredits } from "@/lib/digital-showcases"

export const dynamic = "force-dynamic"
export const revalidate = 0

const safeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
const publicListing = (listing: Record<string, any> | null) => {
  if (!listing) return false
  return ["approved", undefined, null].includes(listing.review_status) &&
    ["available", "active", undefined].includes(listing.status) &&
    ["available", undefined, null].includes(listing.availability_status) &&
    listing.is_published !== false && listing.published !== false && listing.is_active !== false
}

export async function GET(request: Request) {
  const admin = await getCurrentUser()
  if (!admin || admin.user_type !== "admin") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  try {
    const { db } = await connectToDatabase()
    await ensureAgentSubscriptionIndexes(db)
    await ensureNotificationIndexes(db)
    const url = new URL(request.url)
    const page = Math.max(1, Math.min(10000, Number(url.searchParams.get("page")) || 1))
    const limit = Math.max(10, Math.min(100, Number(url.searchParams.get("limit")) || 25))
    const status = url.searchParams.get("status") || ""
    const search = (url.searchParams.get("q") || "").trim().slice(0, 100)
    const sort = url.searchParams.get("sort") === "oldest" ? 1 : -1
    const query: Record<string, any> = {}
    if (["draft", "pending_review", "changes_requested", "published", "active", "rejected", "suspended", "archived"].includes(status)) query.status = status
    const pipeline: Record<string, any>[] = [
      { $match: query },
      { $lookup: { from: "users", localField: "agent_id", foreignField: "_id", as: "owner" } },
      { $unwind: { path: "$owner", preserveNullAndEmptyArrays: true } },
      { $lookup: { from: "listings", localField: "listing_id", foreignField: "_id", as: "listing" } },
      { $unwind: { path: "$listing", preserveNullAndEmptyArrays: true } },
      { $lookup: { from: "agent_subscriptions", localField: "subscription_id", foreignField: "_id", as: "subscription" } },
      { $unwind: { path: "$subscription", preserveNullAndEmptyArrays: true } },
    ]
    if (search) {
      const regex = { $regex: safeRegex(search), $options: "i" }
      pipeline.push({ $match: { $or: [{ "listing.property_name": regex }, { slug: regex }, { "owner.username": regex }, { "owner.display_name": regex }, { "owner.name": regex }, { "owner.email": regex }, { "owner.phone_number": regex }, { listing_id: ObjectId.isValid(search) ? new ObjectId(search) : null }] } })
    }
    const recordsPipeline = [...pipeline, { $sort: { created_at: sort, _id: sort } }, { $skip: (page - 1) * limit }, { $limit: limit }, { $project: {
      slug: 1, status: 1, created_at: 1, updated_at: 1, submitted_at: 1, reviewed_at: 1, published_at: 1, suspended_at: 1, archived_at: 1,
      agent_id: 1, listing_id: 1, subscription_id: 1, associate_feedback: 1, review_history: 1, admin_notes: 1, credit_reserved: 1,
      title_override: 1, description_override: 1, enquiry_count: 1, last_enquiry_at: 1, "owner.username": 1, "owner.display_name": 1, "owner.name": 1, "owner.email": 1, "owner.phone_number": 1,
      "listing.property_name": 1, "listing.main_thumbnail": 1, "listing.review_status": 1, "listing.status": 1, "listing.is_published": 1, "listing.published": 1,
      "subscription.plan_name": 1, "subscription.plan_code": 1, "subscription.showcase_credits_granted": 1, "subscription.showcase_credits_used": 1, "subscription.showcase_credits_reserved": 1,
    } }]
    const [showcases, total, counts, transactions, settings, associates] = await Promise.all([
      db.collection<any>("digital_showcases").aggregate(recordsPipeline).toArray(),
      db.collection<any>("digital_showcases").aggregate([...pipeline, { $count: "total" }]).toArray(),
      db.collection<any>("digital_showcases").aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]).toArray(),
      db.collection("showcase_credit_transactions").find({}).sort({ created_at: -1 }).limit(100).toArray(),
      db.collection("showcase_site_settings").findOne({ key: "digital-showcase" }),
      db.collection("agent_subscriptions").aggregate([
        { $match: { status: "active", showcase_enabled: true, $and: [{ $or: [{ starts_at: { $exists: false } }, { starts_at: { $lte: new Date() } }] }, { $or: [{ expires_at: null }, { expires_at: { $exists: false } }, { expires_at: { $gt: new Date() } }] }] } },
        { $sort: { created_at: -1 } }, { $group: { _id: "$agent_id", subscription: { $first: "$$ROOT" } } },
        { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "owner" } }, { $unwind: { path: "$owner", preserveNullAndEmptyArrays: false } },
        { $project: { agent_id: "$_id", subscription_id: "$subscription._id", plan_name: "$subscription.plan_name", granted: "$subscription.showcase_credits_granted", used: "$subscription.showcase_credits_used", reserved: "$subscription.showcase_credits_reserved", owner_name: { $ifNull: ["$owner.display_name", "$owner.username"] }, email: "$owner.email" } },
      ]).toArray(),
    ])
    const pageIds = showcases.map((row: any) => row._id as ObjectId)
    const [sourceRows, creditRows] = pageIds.length ? await Promise.all([
      db.collection("enquiries").aggregate([
        { $match: { showcase_id: { $in: pageIds.map(String) } } },
        { $group: { _id: { showcase: "$showcase_id", source: "$enquiry_source" }, count: { $sum: 1 } } },
      ]).toArray(),
      db.collection("showcase_credit_transactions").find({ showcase_id: { $in: pageIds }, source: { $in: ["showcase_creation", "showcase_approval", "showcase_rejection"] } }).sort({ created_at: 1 }).toArray(),
    ]) : [[], []]
    const sourcesByShowcase = new Map<string, Record<string, number>>()
    for (const row of sourceRows as any[]) {
      const key = String(row._id.showcase)
      sourcesByShowcase.set(key, { ...(sourcesByShowcase.get(key) || {}), [String(row._id.source || "unknown")]: Number(row.count) })
    }
    const creditsByShowcase = new Map<string, Array<{ id: string; type: string; source: string; amount: number; at: string }>>()
    for (const row of creditRows as any[]) {
      const key = String(row.showcase_id)
      creditsByShowcase.set(key, [...(creditsByShowcase.get(key) || []), { id: String(row.idempotency_key || row._id), type: String(row.type), source: String(row.source), amount: transactionCredits(row), at: row.created_at ? new Date(row.created_at).toISOString() : "" }])
    }
    const normalize = (row: any) => ({ ...row, _id: String(row._id), agent_id: String(row.agent_id || ""), listing_id: String(row.listing_id || ""), subscription_id: String(row.subscription_id || ""),
      enquiry_count: Number(row.enquiry_count || 0),
      enquiry_sources: sourcesByShowcase.get(String(row._id)) || {},
      credit_refs: creditsByShowcase.get(String(row._id)) || [],
      owner: row.owner ? { ...row.owner, phone_number: row.owner.phone_number || "" } : null,
      listing: row.listing ? { ...row.listing } : null,
      plan_name: row.subscription?.plan_name || row.subscription?.plan_code || "Unknown",
    })
    const countMap = Object.fromEntries(counts.map((item) => [item._id, item.count]))
    const totalCount = Number(total[0]?.total || 0)
    return NextResponse.json({
      showcases: showcases.map(normalize), pagination: { page, limit, total: totalCount, pages: Math.max(1, Math.ceil(totalCount / limit)) },
      summary: { total: Object.values(countMap).reduce((sum: number, count: any) => sum + Number(count), 0), pending: countMap.pending_review || 0, published: (countMap.published || 0) + (countMap.active || 0), changesRequested: countMap.changes_requested || 0, suspended: countMap.suspended || 0, unavailable: countMap.archived || 0 },
      associates: associates.map((row: any) => ({ ...row, agent_id: String(row.agent_id), subscription_id: String(row.subscription_id) })),
      transactions: transactions.map((row: any) => ({ ...row, _id: String(row._id), agent_id: String(row.agent_id || ""), subscription_id: String(row.subscription_id || ""), showcase_id: row.showcase_id ? String(row.showcase_id) : "", amount: transactionCredits(row) })),
      settings: resolveShowcaseSettings(settings),
      creditsPerPage: SHOWCASE_CREDITS_PER_PAGE,
    })
  } catch (error) {
    console.error("[admin/showcases] Failed to load data:", error)
    return NextResponse.json({ error: "Could not load showcase administration." }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  const admin = await getCurrentUser()
  if (!admin || admin.user_type !== "admin") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  let notification: { agentId: string; type: "showcase_approved" | "showcase_changes_requested" | "showcase_rejected" | "showcase_suspended" | "showcase_reactivated" | "showcase_archived"; title: string; description: string; eventId: string } | null = null
  try {
    const body = await request.json()
    const action = typeof body?.action === "string" ? body.action : ""
    const reason = typeof body?.reason === "string" ? body.reason.trim().slice(0, 500) : ""
    if (!reason) return NextResponse.json({ error: "An audit reason is required." }, { status: 400 })
    const { client, db } = await connectToDatabase()
    await ensureAgentSubscriptionIndexes(db)
    await ensureNotificationIndexes(db)
    const session = client.startSession()
    try {
      await session.withTransaction(async () => {
        const now = new Date()
        if (action === "configure") {
          const brandName = typeof body.brandName === "string" ? body.brandName.trim() : ""
          if (!brandName || brandName.length > 80) throw new Error("INVALID_BRAND")
          if (!Array.isArray(body.permittedTemplates) || body.permittedTemplates.some((item: unknown) => item !== "premium")) throw new Error("INVALID_TEMPLATE")
          const creditCost = Number(body.creditCost)
          if (!Number.isSafeInteger(creditCost) || creditCost < 1 || creditCost > 100000) throw new Error("INVALID_COST")
          if (!Array.isArray(body.eligibleStatuses) || body.eligibleStatuses.length === 0 || body.eligibleStatuses.some((item: unknown) => !(SHOWCASE_LISTING_STATUSES as readonly unknown[]).includes(item))) throw new Error("INVALID_STATUSES")
          const collection = db.collection("showcase_site_settings")
          const before = await collection.findOne({ key: "digital-showcase" }, { session })
          const after = {
            brand_name: brandName, permitted_templates: body.permittedTemplates, credit_cost: creditCost, enabled: body.enabled !== false,
            eligible_statuses: body.eligibleStatuses, allow_edit_published: body.allowEditPublished === true, require_approval: body.requireApproval !== false,
          }
          await collection.updateOne({ key: "digital-showcase" }, { $set: { ...after, key: "digital-showcase", updated_by: admin._id, updated_at: now } }, { upsert: true, session })
          await db.collection("admin_activity_logs").insertOne({ actor_id: admin._id, entity_type: "showcase", entity_id: "digital-showcase", action: "showcase_settings_updated", note: reason, before, after, created_at: now }, { session })
          return
        }
        if (action === "grant" || action === "deduct") {
          if (typeof body.associateId !== "string" || !ObjectId.isValid(body.associateId)) throw new Error("INVALID_ASSOCIATE")
          const amount = Number(body.amount)
          if (!Number.isSafeInteger(amount) || amount < 1 || amount > 1000000) throw new Error("INVALID_AMOUNT")
          const agentId = new ObjectId(body.associateId)
          const subscription = await db.collection(SUBSCRIPTION_COLLECTIONS.subscriptions).findOne({ agent_id: agentId, status: "active", $and: [{ $or: [{ starts_at: { $exists: false } }, { starts_at: { $lte: now } }] }, { $or: [{ expires_at: null }, { expires_at: { $exists: false } }, { expires_at: { $gt: now } }] }] }, { session, sort: { created_at: -1 } })
          if (!subscription) throw new Error("SUBSCRIPTION_NOT_FOUND")
          const granted = Number(subscription.showcase_credits_granted || 0), used = Number(subscription.showcase_credits_used || 0), reserved = Number(subscription.showcase_credits_reserved || 0)
          if (action === "deduct" && granted - amount < used + reserved) throw new Error("INSUFFICIENT_BALANCE")
          const nextGranted = action === "grant" ? granted + amount : granted - amount
          await db.collection(SUBSCRIPTION_COLLECTIONS.subscriptions).updateOne({ _id: subscription._id }, { $set: { showcase_credits_granted: nextGranted, ...(action === "grant" ? { showcase_enabled: true } : {}), updated_at: now } }, { session })
          await db.collection("showcase_credit_transactions").insertOne({ agent_id: agentId, subscription_id: subscription._id, showcase_id: null, source: "admin_adjustment", type: action, amount, credit_scale: 1, balance_after: Math.max(0, nextGranted - used - reserved), reason, actor_id: admin._id, idempotency_key: `admin-showcase:${randomUUID()}`, created_at: now }, { session })
          await db.collection("admin_activity_logs").insertOne({ actor_id: admin._id, agent_id: agentId, entity_type: "subscription_plan", entity_id: subscription._id.toString(), action: `showcase_credit_${action}`, note: reason, before: { granted, used, reserved }, after: { granted: nextGranted, used, reserved }, created_at: now }, { session })
          return
        }
        if (action === "note") {
          const id = parseShowcaseId(body.showcaseId)
          const text = typeof body.note === "string" ? body.note.trim().slice(0, 2000) : ""
          if (!text) throw new Error("INVALID_NOTE")
          const record = await db.collection<any>("digital_showcases").findOne({ _id: id }, { session })
          if (!record) throw new Error("SHOWCASE_NOT_FOUND")
          await db.collection<any>("digital_showcases").updateOne({ _id: id }, { $push: { admin_notes: { author_id: admin._id, note: text, created_at: now } } as any, $set: { updated_at: now } }, { session })
          await db.collection("admin_activity_logs").insertOne({ actor_id: admin._id, entity_type: "showcase", entity_id: id.toString(), action: "showcase_internal_note_added", note: reason, created_at: now }, { session })
          return
        }

        const id = parseShowcaseId(body.showcaseId)
        const record = await db.collection<any>("digital_showcases").findOne({ _id: id }, { session })
        if (!record) throw new Error("SHOWCASE_NOT_FOUND")
        const listing = await db.collection("listings").findOne({ _id: record.listing_id }, { session })
        const ownerMatches = listing?.associate != null && String(listing.associate) === String(record.agent_id)
        const eligible = publicListing(listing) && ownerMatches
        let nextStatus = ""
        let consumedCredit = false
        let releaseCredit = false
        switch (action) {
          case "approve":
            if (record.status === "published" || record.status === "active") return
            if (record.status !== "pending_review") throw new Error("INVALID_TRANSITION")
            if (!eligible) throw new Error("LISTING_INELIGIBLE")
            if (record.credit_reserved === true) { consumedCredit = true }
            else if (record.status !== "active") throw new Error("CREDIT_RESERVATION_MISSING")
            nextStatus = "published"
            break
          case "request_changes":
            if (record.status !== "pending_review") throw new Error("INVALID_TRANSITION")
            if (!reason) throw new Error("REASON_REQUIRED")
            nextStatus = "changes_requested"
            break
          case "reject":
            if (!["pending_review", "changes_requested", "draft"].includes(record.status)) throw new Error("INVALID_TRANSITION")
            if (record.credit_reserved === true) releaseCredit = true
            nextStatus = "rejected"
            break
          case "suspend":
            if (record.status !== "published" && record.status !== "active") throw new Error("INVALID_TRANSITION")
            nextStatus = "suspended"
            break
          case "reactivate":
            if (record.status !== "suspended") throw new Error("INVALID_TRANSITION")
            if (!eligible) throw new Error("LISTING_INELIGIBLE")
            nextStatus = "published"
            break
          case "archive":
            if (record.status === "archived") return
            nextStatus = "archived"
            if (record.credit_reserved === true) releaseCredit = true
            break
          default: throw new Error("INVALID_ACTION")
        }
        if (consumedCredit || releaseCredit) {
          const cost = Number(record.credit_cost ?? SHOWCASE_CREDITS_PER_PAGE)
          const before = await db.collection<any>(SUBSCRIPTION_COLLECTIONS.subscriptions).findOne({ _id: record.subscription_id }, { session })
          const update = consumedCredit
            ? await db.collection(SUBSCRIPTION_COLLECTIONS.subscriptions).updateOne({ _id: record.subscription_id, showcase_credits_reserved: { $gte: cost } }, { $inc: { showcase_credits_reserved: -cost, showcase_credits_used: cost }, $set: { updated_at: now } }, { session })
            : await db.collection(SUBSCRIPTION_COLLECTIONS.subscriptions).updateOne({ _id: record.subscription_id, showcase_credits_reserved: { $gte: cost } }, { $inc: { showcase_credits_reserved: -cost }, $set: { updated_at: now } }, { session })
          if (!update.modifiedCount) throw new Error("CREDIT_RESERVATION_MISSING")
          const available = Math.max(0, Number(before?.showcase_credits_granted || 0) - Number(before?.showcase_credits_used || 0) - Number(before?.showcase_credits_reserved || 0))
          const balanceAfter = consumedCredit ? available : available + cost
          if (consumedCredit) await db.collection("showcase_credit_transactions").insertOne({ agent_id: record.agent_id, subscription_id: record.subscription_id, showcase_id: id, listing_id: record.listing_id, source: "showcase_approval", type: "consume", amount: cost, credit_scale: 1, balance_after: balanceAfter, actor_id: admin._id, idempotency_key: `showcase-consume:${id}`, created_at: now }, { session })
          if (releaseCredit) await db.collection("showcase_credit_transactions").insertOne({ agent_id: record.agent_id, subscription_id: record.subscription_id, showcase_id: id, listing_id: record.listing_id, source: "showcase_rejection", type: "release", amount: cost, credit_scale: 1, balance_after: balanceAfter, reason, actor_id: admin._id, idempotency_key: `showcase-release:${id}`, created_at: now }, { session })
        }
        const associateFeedback = ["request_changes", "reject", "suspend"].includes(action) ? reason : record.associate_feedback || ""
        await db.collection<any>("digital_showcases").updateOne({ _id: id, status: record.status }, {
          $set: { status: nextStatus, updated_at: now, reviewed_at: now, reviewed_by: admin._id, admin_reason: reason,
            ...(action === "approve" ? { published_at: now, associate_feedback: "" } : {}),
            ...(action === "suspend" ? { suspended_at: now, associate_feedback: reason } : {}),
            ...(action === "archive" ? { archived_at: now } : {}),
            ...(consumedCredit || releaseCredit ? { credit_reserved: false, ...(consumedCredit ? { credit_consumed: true, consumed_at: now } : { credit_released_at: now }) } : {}),
            ...(["request_changes", "reject"].includes(action) ? { associate_feedback: associateFeedback } : {}),
          },
          $push: { review_history: { status: nextStatus, actor_id: admin._id, note: reason, created_at: now } } as any,
        }, { session })
        await db.collection("admin_activity_logs").insertOne({ actor_id: admin._id, agent_id: record.agent_id, entity_type: "showcase", entity_id: id.toString(), action: `showcase_${action}`, note: reason, before: { status: record.status }, after: { status: nextStatus }, created_at: now }, { session })
        const notices: Record<string, NonNullable<typeof notification>> = {
          approve: { agentId: String(record.agent_id), type: "showcase_approved", title: "Showcase published", description: "Your property showcase has been approved and is now public.", eventId: `${id}:published` },
          request_changes: { agentId: String(record.agent_id), type: "showcase_changes_requested", title: "Showcase changes requested", description: reason, eventId: `${id}:changes:${now.getTime()}` },
          reject: { agentId: String(record.agent_id), type: "showcase_rejected", title: "Showcase rejected", description: reason, eventId: `${id}:rejected:${now.getTime()}` },
          suspend: { agentId: String(record.agent_id), type: "showcase_suspended", title: "Showcase suspended", description: reason, eventId: `${id}:suspended:${now.getTime()}` },
          reactivate: { agentId: String(record.agent_id), type: "showcase_reactivated", title: "Showcase reactivated", description: "Your property showcase is public again.", eventId: `${id}:reactivated:${now.getTime()}` },
          archive: { agentId: String(record.agent_id), type: "showcase_archived", title: "Showcase archived", description: reason, eventId: `${id}:archived:${now.getTime()}` },
        }
        notification = notices[action] || null
        if (notification) await createUserNotification(db, notification.agentId, { eventId: notification.eventId, type: notification.type, title: notification.title, description: notification.description, href: "/associate/properties" }, session)
      })
    } finally { await session.endSession() }
    return NextResponse.json({ success: true })
  } catch (error) {
    const message = error instanceof Error ? error.message : ""
    const status = ["SHOWCASE_NOT_FOUND", "SUBSCRIPTION_NOT_FOUND"].includes(message) ? 404 : message.startsWith("INVALID") || message === "REASON_REQUIRED" ? 400 : ["INSUFFICIENT_BALANCE", "INVALID_TRANSITION", "LISTING_INELIGIBLE", "CREDIT_RESERVATION_MISSING"].includes(message) ? 409 : 500
    if (status === 500) console.error("[admin/showcases] Update failed:", error)
    const messages: Record<string, string> = {
      INVALID_SHOWCASE: "Invalid showcase.", SHOWCASE_NOT_FOUND: "Showcase not found.", INVALID_ASSOCIATE: "Invalid associate.", INVALID_AMOUNT: "Amount must be a whole number from 1 to 1,000,000.",
      INVALID_COST: "Credit cost must be a whole number from 1 to 100,000.", INVALID_STATUSES: "Choose at least one valid eligible listing status.",
      INVALID_ACTION: "Invalid administrative action.", INVALID_BRAND: "Brand name must contain 1–80 characters.", INVALID_TEMPLATE: "Choose from the supported premium template.", SUBSCRIPTION_NOT_FOUND: "Associate subscription not found.",
      INSUFFICIENT_BALANCE: "Cannot deduct credits that are already used or reserved.", INVALID_TRANSITION: "This action is not available for the showcase's current status.",
      LISTING_INELIGIBLE: "The listing must remain approved, published, active, and owned by this associate.", CREDIT_RESERVATION_MISSING: "The reserved showcase credit could not be verified.", INVALID_NOTE: "An internal note is required.", REASON_REQUIRED: "A reason is required.",
    }
    return NextResponse.json({ error: messages[message] || "Could not update showcase." }, { status })
  }
}

function parseShowcaseId(value: unknown) {
  if (typeof value !== "string" || !ObjectId.isValid(value)) throw new Error("INVALID_SHOWCASE")
  return new ObjectId(value)
}
