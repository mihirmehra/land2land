import { NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { getDatabase } from "@/lib/mongodb"
import { ensureAgentSubscriptionIndexes, SUBSCRIPTION_COLLECTIONS } from "@/lib/agent-subscriptions"
import { getRazorpayCredentials, verifyRazorpayCheckoutSignature } from "@/lib/razorpay"
import { fulfillRazorpaySubscriptionPayment } from "@/lib/razorpay-fulfillment"
import { enforceRateLimit, RATE_LIMIT_PRESETS } from "@/lib/rate-limit"

export const dynamic = "force-dynamic"
export const revalidate = 0
export const runtime = "nodejs"
export const preferredRegion = "bom1"

export async function POST(request: Request) {
  const user = await getCurrentUser()
  if (!user || user.user_type !== "associate") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  const limited = await enforceRateLimit(request, RATE_LIMIT_PRESETS.checkoutVerify, { identifier: user._id.toHexString() })
  if (limited) return limited
  if (!getRazorpayCredentials()) {
    return NextResponse.json({ error: "Online payments are not configured yet." }, { status: 503 })
  }

  try {
    const body = await request.json()
    const orderId = typeof body?.razorpay_order_id === "string" ? body.razorpay_order_id : ""
    const providerPaymentId = typeof body?.razorpay_payment_id === "string" ? body.razorpay_payment_id : ""
    const signature = typeof body?.razorpay_signature === "string" ? body.razorpay_signature : ""
    if (!/^order_[A-Za-z0-9]+$/.test(orderId) || !/^pay_[A-Za-z0-9]+$/.test(providerPaymentId) || !/^[a-f\d]{64}$/i.test(signature)) {
      return NextResponse.json({ error: "Payment details are invalid." }, { status: 400 })
    }

    const db = await getDatabase()
    await ensureAgentSubscriptionIndexes(db)
    const paymentRecord = await db.collection(SUBSCRIPTION_COLLECTIONS.payments).findOne({
      agent_id: user._id,
      provider: "razorpay",
      provider_order_id: orderId,
    })
    if (!paymentRecord) return NextResponse.json({ error: "Payment order was not found for this associate." }, { status: 404 })
    if (paymentRecord.status === "paid" && paymentRecord.subscription_id) {
      return NextResponse.json({ success: true, alreadyProcessed: true })
    }
    if (paymentRecord.status !== "pending") {
      return NextResponse.json({ error: "This payment order is no longer payable." }, { status: 409 })
    }
    if (!verifyRazorpayCheckoutSignature(orderId, providerPaymentId, signature)) {
      return NextResponse.json({ error: "Payment signature could not be verified." }, { status: 400 })
    }

    await fulfillRazorpaySubscriptionPayment({ db, paymentRecord, paymentId: providerPaymentId })
    return NextResponse.json({ success: true })
  } catch (error) {
    const status = typeof (error as { status?: unknown })?.status === "number"
      ? Number((error as { status: number }).status)
      : 500
    if (status >= 500) console.error("[agent/subscription/checkout/verify] Payment verification failed:", error instanceof Error ? error.name : "unknown")
    return NextResponse.json({ error: status >= 500 ? "Could not verify payment. Contact support before trying to pay again." : (error as Error).message }, { status })
  }
}
