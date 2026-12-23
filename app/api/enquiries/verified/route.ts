import { NextResponse } from "next/server"
import { ObjectId } from "mongodb"
import { getDatabase } from "@/lib/mongodb"
import { normalizePhoneE164 } from "@/lib/phone"
import { clientIp, consumeOtpChallenge, newCorrelationId, otpErrorResponse } from "@/lib/otp-auth"
import { getPublicShowcase, listingIsPublic } from "@/lib/digital-showcases"
import { createUserNotification, notifyRoleUsers } from "@/lib/notifications"
import { sendEmail, propertyEnquiryAdminTemplate } from "@/lib/email"
import type { LeadSource } from "@/lib/models"

export const dynamic = "force-dynamic"

const COMPANY_EMAIL = process.env.SMTP_USER || "land2land.comfobirth@gmail.com"
const DUPLICATE_WINDOW_MS = 24 * 60 * 60 * 1000
const SOURCES = ["property_detail", "digital_showcase"] as const
type EnquirySource = (typeof SOURCES)[number]

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status })
}

function text(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : ""
}

/**
 * Shared by the property page and the digital showcase. The browser only sends
 * what the visitor typed plus an OTP proof; the listing, its owner and the
 * lead source are resolved here so none of them can be forged. Submitting an
 * enquiry never creates an account or a session.
 */
export async function POST(request: Request) {
  const requestId = newCorrelationId()
  try {
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== "object" || Array.isArray(body)) return fail("Invalid request.", 400)

    // Hidden field real visitors never fill in; pretend success so bots learn nothing.
    if (text(body.website, 200)) return NextResponse.json({ success: true })

    const source = body.source as EnquirySource
    if (!SOURCES.includes(source)) return fail("Invalid enquiry source.", 400)

    const name = text(body.name, 80)
    if (name.length < 2) return fail("Please enter your name.", 400)
    const email = text(body.email, 120)
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("Please enter a valid email address.", 400)
    const message = text(body.message, 1000)
    if (body.consent !== true) return fail("Please agree to be contacted about this property.", 400)

    const phoneE164 = normalizePhoneE164(body.phone)
    if (!phoneE164) return fail("Please enter a valid 10-digit Indian mobile number.", 400)
    const phone = phoneE164.slice(-10)

    const db = await getDatabase()

    let listing: Record<string, any> | null = null
    let showcase: Record<string, any> | null = null
    if (source === "digital_showcase") {
      const slug = text(body.showcase_slug, 120)
      const data = slug ? await getPublicShowcase(db, slug) : null
      listing = data?.listing ?? null
      showcase = data?.showcase ?? null
    } else {
      const id = text(body.property_id, 40)
      const found = ObjectId.isValid(id) ? await db.collection("listings").findOne({ _id: new ObjectId(id) }) : null
      listing = listingIsPublic(found) ? found : null
    }
    if (!listing) return fail("This property is no longer available for enquiries.", 404)

    const challengeId = text(body.challenge_id, 40)
    const listingId = String(listing._id)

    // A retry of a request that already succeeded must not show the visitor an error.
    const replay = challengeId ? await db.collection("enquiries").findOne({ otp_challenge_id: challengeId }, { projection: { _id: 1 } }) : null
    if (replay) return NextResponse.json({ success: true, id: String(replay._id) })

    await consumeOtpChallenge({
      challengeId: body.challenge_id,
      phoneE164,
      purpose: "enquiry",
      code: body.code,
      accessToken: body.access_token,
      ip: clientIp(request),
      correlationId: requestId,
    })

    const since = new Date(Date.now() - DUPLICATE_WINDOW_MS)
    const duplicate = await db.collection("enquiries").findOne(
      { phone, property_id: listingId, enquiry_source: source, created_at: { $gte: since } },
      { projection: { _id: 1 } },
    )
    if (duplicate) return NextResponse.json({ success: true, id: String(duplicate._id), duplicate: true })

    const propertyName = String(listing.title || listing.name || listing.property_name || "Property listing")
    const propertySlug = String(listing.slug || "")
    const ownerRaw = listing.associate ? String(listing.associate) : ""
    const owner = ObjectId.isValid(ownerRaw)
      ? await db.collection("users").findOne({ _id: new ObjectId(ownerRaw) }, { projection: { user_type: 1 } })
      : null
    const ownerId = owner ? ownerRaw : null
    const ownerType: "admin" | "associate" = owner?.user_type === "associate" ? "associate" : "admin"
    const sourceUrl = source === "digital_showcase" ? `/showcase/${showcase?.slug}` : propertySlug ? `/properties/${propertySlug}` : null
    const now = new Date()

    const inserted = await db.collection("enquiries").insertOne({
      name,
      email,
      phone,
      message,
      property_id: listingId,
      property_name: propertyName,
      property_slug: propertySlug,
      enquiry_type: "property",
      enquiry_source: source,
      source: source === "digital_showcase" ? "digital_showcase" : "property_detail_page",
      showcase_id: showcase ? String(showcase._id) : null,
      showcase_slug: showcase ? String(showcase.slug) : null,
      associate_id: ownerId,
      buyer_user_id: null,
      phone_verified: true,
      otp_challenge_id: challengeId,
      consent_given: true,
      status: "new",
      created_at: now,
      updated_at: now,
    })

    const leadSource: LeadSource = "property_enquiry"
    await db.collection("leads").insertOne({
      name,
      email,
      phone,
      message,
      property_id: listingId,
      property_name: propertyName,
      property_slug: propertySlug || null,
      source: leadSource,
      enquiry_source: source,
      showcase_id: showcase ? String(showcase._id) : null,
      source_url: sourceUrl,
      property_owner_id: ownerId,
      property_owner_type: ownerType,
      buyer_user_id: null,
      phone_verified: true,
      status: "new",
      priority: "medium",
      notes: [],
      created_at: now,
      updated_at: now,
    })

    if (showcase) {
      await db.collection("digital_showcases").updateOne({ _id: showcase._id }, { $inc: { enquiry_count: 1 }, $set: { last_enquiry_at: now } })
    }

    try {
      const event = {
        eventId: inserted.insertedId.toString(),
        type: "enquiry_received" as const,
        title: source === "digital_showcase" ? "New enquiry from your digital showcase" : "New property enquiry",
        description: `${name} enquired about ${propertyName}.`,
        href: ownerType === "associate" ? "/associate/leads" : "/admin/leads",
      }
      if (ownerId) await createUserNotification(db, ownerId, event)
      else await notifyRoleUsers(db, "admin", event)
    } catch (notificationError) {
      console.error("[v0] Could not create enquiry notification:", notificationError)
    }

    try {
      await sendEmail({
        to: COMPANY_EMAIL,
        subject: `New ${source === "digital_showcase" ? "showcase" : "property"} enquiry: ${propertyName}`,
        html: propertyEnquiryAdminTemplate({ name, email, phone, message, property_name: propertyName, property_slug: propertySlug }),
      })
    } catch (emailError) {
      console.error("[v0] Could not send enquiry email:", emailError)
    }

    return NextResponse.json({ success: true, id: inserted.insertedId.toString() })
  } catch (error) {
    return otpErrorResponse(error, requestId)
  }
}
