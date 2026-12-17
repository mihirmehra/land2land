import { randomUUID } from "node:crypto"
import { ObjectId } from "mongodb"
import QRCode from "qrcode"
import { NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { connectToDatabase, getDatabase } from "@/lib/mongodb"
import { createUserNotification, notifyRoleUsers } from "@/lib/notifications"
import { ensureAgentSubscriptionIndexes, SUBSCRIPTION_COLLECTIONS } from "@/lib/agent-subscriptions"

export const dynamic = "force-dynamic"
export const revalidate = 0

const isVisibleListing = (listing: Record<string, any> | null) => {
  if (!listing) return false
  return ["approved", undefined, null].includes(listing.review_status) &&
    ["available", "active", undefined].includes(listing.status) &&
    ["available", undefined, null].includes(listing.availability_status) &&
    listing.is_published !== false && listing.published !== false && listing.is_active !== false
}

const serialize = (record: Record<string, any>) => ({
  id: String(record._id), listingId: String(record.listing_id), slug: record.slug,
  status: record.status, createdAt: record.created_at, submittedAt: record.submitted_at,
  titleOverride: record.title_override || "", descriptionOverride: record.description_override || "",
  feedback: record.associate_feedback || "", history: (record.review_history || []).map((event: Record<string, any>) => ({
    status: event.status, note: event.note || "", createdAt: event.created_at,
  })),
})

export async function GET() {
  const user = await getCurrentUser()
  if (!user || user.user_type !== "associate") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  try {
    const db = await getDatabase()
    const agentId = user._id
    const [subscription, records] = await Promise.all([
      db.collection(SUBSCRIPTION_COLLECTIONS.subscriptions).findOne({ agent_id: agentId }, { sort: { created_at: -1 } }),
      db.collection<any>("digital_showcases").find({ agent_id: agentId }).sort({ created_at: -1 }).limit(100).toArray(),
    ])
    const granted = Number(subscription?.showcase_credits_granted || 0)
    const used = Number(subscription?.showcase_credits_used || 0)
    const reserved = Number(subscription?.showcase_credits_reserved || 0)
    const now = Date.now()
    const validSubscription = subscription?.status === "active" && (!subscription.starts_at || new Date(subscription.starts_at).getTime() <= now) && (!subscription.expires_at || new Date(subscription.expires_at).getTime() > now)
    return NextResponse.json({
      credits: { granted, used, reserved, available: validSubscription ? Math.max(0, granted - used - reserved) : 0, enabled: validSubscription && subscription?.showcase_enabled === true },
      showcases: records.map(serialize),
    })
  } catch (error) {
    console.error("[showcases] Failed to load associate showcases:", error)
    return NextResponse.json({ error: "Could not load showcases." }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user || user.user_type !== "associate") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  let listingIdText = ""
  try {
    const body = await request.json()
    listingIdText = typeof body?.listingId === "string" ? body.listingId : ""
    if (!ObjectId.isValid(listingIdText)) return NextResponse.json({ error: "Select a valid property listing." }, { status: 400 })

    const { client, db } = await connectToDatabase()
    await ensureAgentSubscriptionIndexes(db)
    const listingId = new ObjectId(listingIdText)
    const agentId = user._id
    const session = client.startSession()
    const slug = `${randomUUID().replaceAll("-", "").slice(0, 16)}-${randomUUID().replaceAll("-", "").slice(0, 6)}`
    const qrCode = await QRCode.toDataURL(`https://land2land.com/showcase/${slug}`, { errorCorrectionLevel: "M", margin: 1, width: 480 })
    let created: { slug: string; id: ObjectId; existing?: boolean } | null = null

    try {
      created = await session.withTransaction(async (): Promise<{ slug: string; id: ObjectId; existing?: boolean }> => {
        const [listing, account] = await Promise.all([
          db.collection("listings").findOne({ _id: listingId, associate: { $in: [agentId, agentId.toHexString()] } }, { session }),
          db.collection("users").findOne({ _id: agentId, user_type: "associate", account_status: { $in: ["active", null] } }, { session, projection: { _id: 1 } }),
        ])
        if (!account) throw new Error("ASSOCIATE_INACTIVE")
        if (!isVisibleListing(listing)) throw new Error("LISTING_INELIGIBLE")

        const prior = await db.collection<any>("digital_showcases").findOne({ listing_id: listingId }, { session })
        if (prior) {
          if (String(prior.agent_id) !== String(agentId)) throw new Error("SHOWCASE_CONFLICT")
          return { slug: prior.slug, id: prior._id, existing: true }
        }

        const now = new Date()
        const subscription = await db.collection(SUBSCRIPTION_COLLECTIONS.subscriptions).findOne({
          agent_id: agentId, status: "active", showcase_enabled: true,
          $and: [
            { $or: [{ starts_at: { $exists: false } }, { starts_at: { $lte: now } }] },
            { $or: [{ expires_at: null }, { expires_at: { $exists: false } }, { expires_at: { $gt: now } }] },
          ],
        }, { session, sort: { created_at: -1 } })
        if (!subscription) throw new Error("SHOWCASE_ENTITLEMENT_REQUIRED")
        const granted = Number(subscription.showcase_credits_granted || 0)
        const used = Number(subscription.showcase_credits_used || 0)
        const reserved = Number(subscription.showcase_credits_reserved || 0)
        if (granted - used - reserved < 1) throw new Error("NO_SHOWCASE_CREDITS")
        const settings = await db.collection("showcase_site_settings").findOne({ key: "digital-showcase" }, { session })
        if (!(Array.isArray(settings?.permitted_templates) ? settings.permitted_templates : ["premium"]).includes("premium")) throw new Error("SHOWCASE_TEMPLATE_UNAVAILABLE")

        const inserted = await db.collection<any>("digital_showcases").insertOne({
          listing_id: listingId, agent_id: agentId, subscription_id: subscription._id, slug,
          template: "premium", qr_code_data_url: qrCode, status: "pending_review", credit_reserved: true,
          review_history: [{ status: "pending_review", actor_id: agentId, created_at: now }],
          created_at: now, updated_at: now, submitted_at: now,
        }, { session })
        const reserve = await db.collection(SUBSCRIPTION_COLLECTIONS.subscriptions).updateOne({
          _id: subscription._id, showcase_enabled: true, showcase_credits_granted: { $gte: used + reserved + 1 },
        }, { $inc: { showcase_credits_reserved: 1 }, $set: { updated_at: now } }, { session })
        if (!reserve.modifiedCount) throw new Error("NO_SHOWCASE_CREDITS")
        await db.collection("showcase_credit_transactions").insertOne({
          agent_id: agentId, subscription_id: subscription._id, showcase_id: inserted.insertedId,
          source: "showcase_creation", type: "reserve", amount: 1, idempotency_key: `showcase-reserve:${listingId.toHexString()}`, created_at: now,
        }, { session })
        return { slug, id: inserted.insertedId }
      })
    } finally { await session.endSession() }

    if (!created) return NextResponse.json({ error: "Could not create this showcase." }, { status: 500 })
    if (!created.existing) {
      await notifyRoleUsers(db, "admin", { eventId: created.id.toString(), type: "showcase_submitted", title: "Showcase submitted for review", description: "An associate submitted a property showcase for review.", href: "/admin/showcases" })
      await createUserNotification(db, String(agentId), { eventId: created.id.toString(), type: "showcase_submitted", title: "Showcase submitted", description: "Your property showcase is awaiting administrator review.", href: "/associate/properties" })
    }
    return NextResponse.json({ url: `https://land2land.com/showcase/${created.slug}`, existing: created.existing === true }, { status: created.existing ? 200 : 201 })
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && Number((error as { code?: unknown }).code) === 11000 && ObjectId.isValid(listingIdText)) {
      const db = await getDatabase()
      const existing = await db.collection<any>("digital_showcases").findOne({ listing_id: new ObjectId(listingIdText), agent_id: user._id })
      if (existing) return NextResponse.json({ url: `https://land2land.com/showcase/${existing.slug}`, existing: true }, { status: 200 })
    }
    const code = error instanceof Error ? error.message : ""
    const response: [number, string] = code === "LISTING_INELIGIBLE" ? [400, "Only your approved, published, active listings can be showcased."]
      : code === "ASSOCIATE_INACTIVE" ? [403, "Your associate account must be active to create a showcase."]
      : code === "SHOWCASE_ENTITLEMENT_REQUIRED" ? [403, "An active subscription with showcase benefits is required."]
      : code === "SHOWCASE_TEMPLATE_UNAVAILABLE" ? [403, "Digital Property Showcases are temporarily unavailable. Contact an administrator."]
      : code === "NO_SHOWCASE_CREDITS" ? [409, "No showcase credits are available."]
      : code === "SHOWCASE_CONFLICT" ? [409, "This listing already has a showcase."]
      : [500, "Could not create showcase."]
    if (response[0] === 500) console.error("[showcases] Creation failed:", error)
    return NextResponse.json({ error: response[1] }, { status: response[0] })
  }
}

export async function PATCH(request: Request) {
  const user = await getCurrentUser()
  if (!user || user.user_type !== "associate") return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  try {
    const body = await request.json()
    if (typeof body?.showcaseId !== "string" || !ObjectId.isValid(body.showcaseId)) return NextResponse.json({ error: "Invalid showcase." }, { status: 400 })
    const db = await getDatabase()
    const id = new ObjectId(body.showcaseId)
    const showcase = await db.collection<any>("digital_showcases").findOne({ _id: id, agent_id: user._id })
    if (!showcase) return NextResponse.json({ error: "Showcase not found." }, { status: 404 })
    const now = new Date()
    if (body.action === "submit") {
      if (showcase.status !== "changes_requested") return NextResponse.json({ error: "Only showcases with requested changes can be resubmitted." }, { status: 409 })
      await db.collection<any>("digital_showcases").updateOne({ _id: id, agent_id: user._id, status: "changes_requested" }, {
        $set: { status: "pending_review", submitted_at: now, updated_at: now, associate_feedback: "" },
        $push: { review_history: { status: "pending_review", actor_id: user._id, created_at: now } } as any,
      })
      await notifyRoleUsers(db, "admin", { eventId: `${id}:resubmitted:${now.getTime()}`, type: "showcase_submitted", title: "Showcase resubmitted", description: "An associate updated a showcase for review.", href: "/admin/showcases" })
      return NextResponse.json({ success: true })
    }
    if (!["changes_requested", "draft"].includes(showcase.status)) return NextResponse.json({ error: "This showcase cannot be edited in its current status." }, { status: 409 })
    const title = typeof body.titleOverride === "string" ? body.titleOverride.trim().slice(0, 120) : showcase.title_override || ""
    const description = typeof body.descriptionOverride === "string" ? body.descriptionOverride.trim().slice(0, 3000) : showcase.description_override || ""
    await db.collection<any>("digital_showcases").updateOne({ _id: id, agent_id: user._id, status: showcase.status }, {
      $set: { title_override: title, description_override: description, updated_at: now },
      $push: { review_history: { status: "presentation_updated", actor_id: user._id, created_at: now } } as any,
    })
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("[showcases] Associate update failed:", error)
    return NextResponse.json({ error: "Could not update showcase." }, { status: 500 })
  }
}
