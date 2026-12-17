import { createHash } from "node:crypto"
import { NextResponse } from "next/server"
import { getDatabase } from "@/lib/mongodb"
import { ensureAgentSubscriptionIndexes, SUBSCRIPTION_COLLECTIONS } from "@/lib/agent-subscriptions"
import { fulfillRazorpaySubscriptionPayment } from "@/lib/razorpay-fulfillment"
import { verifyRazorpayWebhookSignature } from "@/lib/razorpay"

export const dynamic = "force-dynamic"
export const revalidate = 0
export const runtime = "nodejs"
export const preferredRegion = "bom1"

export async function POST(request: Request) {
  if (!process.env.RAZORPAY_WEBHOOK_SECRET?.trim()) {
    return NextResponse.json({ error: "Webhook verification is not configured." }, { status: 503 })
  }
  const signature = request.headers.get("x-razorpay-signature") || ""
  const contentLength = Number(request.headers.get("content-length") || 0)
  if (contentLength > 262144) return NextResponse.json({ error: "Webhook payload is too large." }, { status: 413 })

  const rawBody = await request.text()
  if (Buffer.byteLength(rawBody, "utf8") > 262144 || !verifyRazorpayWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 400 })
  }

  let event: Record<string, any>
  try {
    event = JSON.parse(rawBody)
  } catch {
    return NextResponse.json({ error: "Invalid webhook payload." }, { status: 400 })
  }
  const eventType = typeof event.event === "string" ? event.event : ""
  const payment = event.payload?.payment?.entity
  const supportedEvents = new Set(["payment.authorized", "payment.captured", "payment.failed"])
  const eventId = request.headers.get("x-razorpay-event-id")?.trim() || createHash("sha256").update(rawBody).digest("hex")
  if (eventId.length > 200) return NextResponse.json({ error: "Invalid webhook event ID." }, { status: 400 })

  try {
    const db = await getDatabase()
    await ensureAgentSubscriptionIndexes(db)
    const eventCollection = db.collection("razorpay_webhook_events")
    await eventCollection.createIndex({ event_id: 1 }, { unique: true, name: "razorpay_webhook_event_unique" })
    if (await eventCollection.findOne({ event_id: eventId }, { projection: { _id: 1 } })) {
      return NextResponse.json({ received: true, duplicate: true })
    }

    let result = "ignored"
    if (supportedEvents.has(eventType)) {
      if (!payment || typeof payment.id !== "string" || typeof payment.order_id !== "string") {
        return NextResponse.json({ error: "Webhook payment details are missing." }, { status: 400 })
      }
      const paymentRecord = await db.collection(SUBSCRIPTION_COLLECTIONS.payments).findOne({
        provider: "razorpay",
        provider_order_id: payment.order_id,
      })
      if (!paymentRecord) return NextResponse.json({ error: "Payment order was not found." }, { status: 503 })

      if (eventType === "payment.captured") {
        await fulfillRazorpaySubscriptionPayment({ db, paymentRecord, paymentId: payment.id })
        result = "fulfilled"
      } else {
        await db.collection(SUBSCRIPTION_COLLECTIONS.payments).updateOne(
          { _id: paymentRecord._id, provider: "razorpay", status: "pending" },
          {
            $set: {
              provider_payment_id: payment.id,
              provider_payment_status: eventType === "payment.authorized" ? "authorized" : "failed",
              last_gateway_event: eventType,
              updated_at: new Date(),
            },
          },
        )
        result = "recorded"
      }
    }

    try {
      await eventCollection.insertOne({
        event_id: eventId,
        event_type: eventType || "unknown",
        provider_payment_id: typeof payment?.id === "string" ? payment.id : null,
        result,
        received_at: new Date(),
      })
    } catch (error) {
      if ((error as { code?: number })?.code !== 11000) throw error
      return NextResponse.json({ received: true, duplicate: true })
    }
    return NextResponse.json({ received: true })
  } catch (error) {
    console.error("[webhooks/razorpay] Webhook processing failed:", error instanceof Error ? error.name : "unknown")
    return NextResponse.json({ error: "Webhook processing failed; retry delivery." }, { status: 500 })
  }
}
