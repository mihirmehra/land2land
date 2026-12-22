import { randomUUID } from "node:crypto"
import { ObjectId } from "mongodb"
import QRCode from "qrcode"
import { NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { connectToDatabase, getDatabase } from "@/lib/mongodb"
import { createUserNotification, notifyRoleUsers } from "@/lib/notifications"
import { ensureAgentSubscriptionIndexes, SUBSCRIPTION_COLLECTIONS } from "@/lib/agent-subscriptions"
import { getShowcaseSettings, showcaseBalance, SHOWCASE_CREDITS_PER_PAGE } from "@/lib/digital-showcases"

export const dynamic = "force-dynamic"
export const revalidate = 0

const isVisibleListing = (listing: Record<string, any> | null, eligibleStatuses: string[]) => {
  if (!listing) return false
  return ["approved", undefined, null].includes(listing.review_status) &&
    (listing.status === undefined || listing.status === null || eligibleStatuses.includes(listing.status)) &&
    ["available", undefined, null].includes(listing.availability_status) &&
    listing.is_published !== false && listing.published !== false && listing.is_active !== false
}

const serialize = (record: Record<string, any>) => ({
  id: String(record._id), listingId: String(record.listing_id), slug: record.slug,
  status: record.status, createdAt: record.created_at, submittedAt: record.submitted_at,
  creditCost: Number(record.credit_cost ?? SHOWCASE_CREDITS_PER_PAGE),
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
    await ensureAgentSubscriptionIndexes(db)
    const agentId = user._id
    const [subscription, records, settings] = await Promise.all([
      db.collection(SUBSCRIPTION_COLLECTIONS.subscriptions).findOne({ agent_id: agentId }, { sort: { created_at: -1 } }),
      db.collection<any>("digital_showcases").find({ agent_id: agentId }).sort({ created_at: -1 }).limit(100).toArray(),
      getShowcaseSettings(db),
    ])
    const { granted, used, reserved, available, unlimited } = showcaseBalance(subscription)
    const now = Date.now()
    const validSubscription = subscription?.status === "active" && (!subscription.starts_at || new Date(subscription.starts_at).getTime() <= now) && (!subscription.expires_at || new Date(subscription.expires_at).getTime() > now)
    return NextResponse.json({
      credits: { granted, used, reserved, unlimited: validSubscription && unlimited, available: validSubscription ? available : 0, enabled: validSubscription && subscription?.showcase_enabled === true && settings.enabled },
      settings: { creditCost: settings.creditCost, enabled: settings.enabled, requireApproval: settings.requireApproval, allowEditPublished: settings.allowEditPublished, eligibleStatuses: settings.eligibleStatuses },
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
    type CreatedShowcase = { slug: string; id: ObjectId; existing?: boolean; cost?: number; balance?: number; published?: boolean }
    let created: CreatedShowcase | null = null

    try {
      created = await session.withTransaction(async (): Promise<CreatedShowcase> => {
        const [listing, account, settings] = await Promise.all([
          db.collection("listings").findOne({ _id: listingId, associate: { $in: [agentId, agentId.toHexString()] } }, { session }),
          db.collection("users").findOne({ _id: agentId, user_type: "associate", account_status: { $in: ["active", null] } }, { session, projection: { _id: 1 } }),
          getShowcaseSettings(db, session),
        ])
        if (!account) throw new Error("ASSOCIATE_INACTIVE")
        if (!listing) throw new Error("LISTING_NOT_OWNED")
        if (!isVisibleListing(listing, settings.eligibleStatuses)) throw new Error("LISTING_INELIGIBLE")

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
        if (!settings.enabled) throw new Error("SHOWCASE_DISABLED")
        const cost = settings.creditCost
        const { granted, used, reserved, available, unlimited } = showcaseBalance(subscription)
        if (!unlimited && available < cost) throw new Error("NO_SHOWCASE_CREDITS")
        if (!settings.permittedTemplates.includes("premium")) throw new Error("SHOWCASE_TEMPLATE_UNAVAILABLE")

        const immediate = !settings.requireApproval
        const status = immediate ? "published" : "pending_review"
        const inserted = await db.collection<any>("digital_showcases").insertOne({
          listing_id: listingId, agent_id: agentId, subscription_id: subscription._id, slug,
          template: "premium", qr_code_data_url: qrCode, status, credit_cost: cost,
          credit_reserved: !immediate, ...(immediate ? { credit_consumed: true, consumed_at: now, published_at: now } : {}),
          review_history: [{ status, actor_id: agentId, created_at: now }],
          created_at: now, updated_at: now, submitted_at: now,
        }, { session })
        const reserve = await db.collection(SUBSCRIPTION_COLLECTIONS.subscriptions).updateOne({
          _id: subscription._id, showcase_enabled: true, ...(unlimited ? {} : { showcase_credits_granted: { $gte: used + reserved + cost } }),
        }, { $inc: immediate ? { showcase_credits_used: cost } : { showcase_credits_reserved: cost }, $set: { updated_at: now } }, { session })
        if (!reserve.modifiedCount) throw new Error("NO_SHOWCASE_CREDITS")
        await db.collection("showcase_credit_transactions").insertOne({
          agent_id: agentId, subscription_id: subscription._id, showcase_id: inserted.insertedId, listing_id: listingId,
          source: "showcase_creation", type: immediate ? "consume" : "reserve", amount: cost, credit_scale: 1,
          balance_after: unlimited ? null : Math.max(0, granted - used - reserved - cost), unlimited,
          idempotency_key: `showcase-create:${listingId.toHexString()}`, created_at: now,
        }, { session })
        return { slug, id: inserted.insertedId, cost, balance: unlimited ? undefined : Math.max(0, granted - used - reserved - cost), published: immediate }
      })
    } finally { await session.endSession() }

    if (!created) return NextResponse.json({ error: "Could not create this showcase." }, { status: 500 })
    if (!created.existing && !created.published) {
      await notifyRoleUsers(db, "admin", { eventId: created.id.toString(), type: "showcase_submitted", title: "Showcase submitted for review", description: "An associate submitted a property showcase for review.", href: "/admin/showcases" })
      await createUserNotification(db, String(agentId), { eventId: created.id.toString(), type: "showcase_submitted", title: "Showcase submitted", description: "Your property showcase is awaiting administrator review.", href: "/associate/properties" })
    } else if (!created.existing) {
      await createUserNotification(db, String(agentId), { eventId: created.id.toString(), type: "showcase_published", title: "Showcase published", description: "Your property showcase is live.", href: "/associate/properties" })
    }
    return NextResponse.json({
      url: `https://land2land.com/showcase/${created.slug}`, existing: created.existing === true,
      creditsCharged: created.existing ? 0 : created.cost, balance: created.existing ? undefined : created.balance, published: created.published === true,
    }, { status: created.existing ? 200 : 201 })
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
      : code === "SHOWCASE_DISABLED" ? [403, "Digital Property Showcases are currently turned off."]
      : code === "LISTING_NOT_OWNED" ? [404, "Listing not found."]
      : code === "NO_SHOWCASE_CREDITS" ? [409, "You do not have enough showcase credits for this page."]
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
    const settings = await getShowcaseSettings(db)
    const editable = ["changes_requested", "draft"].includes(showcase.status) || (showcase.status === "published" && settings.allowEditPublished)
    if (!editable) return NextResponse.json({ error: "This showcase cannot be edited in its current status." }, { status: 409 })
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
