import { NextRequest, NextResponse } from "next/server"
import { requireAdminApi } from "@/lib/api-auth"
import { ObjectId } from "mongodb"
import { getCurrentUser } from "@/lib/auth"
import { getDatabase } from "@/lib/mongodb"
import { SUBSCRIPTION_COLLECTIONS } from "@/lib/agent-subscriptions"

export const dynamic = "force-dynamic"
export const revalidate = 0

const statuses = new Set(["pending", "paid", "failed", "refunded"])
const planCodes = new Set(["basic", "standard", "professional", "business", "premium", "enterprise", "starter", "growth", "pro"])

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi("payments.view")
    if (!auth.ok) return auth.response
    const admin = auth.user

  const params = request.nextUrl.searchParams
  const status = params.get("status") || ""
  const purchaseType = params.get("purchase_type") || ""
  const planCode = params.get("plan_code") || ""
  const from = params.get("from") || ""
  const to = params.get("to") || ""
  if ((status && !statuses.has(status)) || (purchaseType && purchaseType !== "subscription") || (planCode && !planCodes.has(planCode))) {
    return NextResponse.json({ error: "Invalid payment filter." }, { status: 400 })
  }
  const filter: Record<string, any> = { provider: "razorpay" }
  if (status) filter.status = status
  if (planCode) filter.plan_code = planCode
  if (from || to) {
    const createdAt: Record<string, Date> = {}
    if (from) {
      const date = new Date(`${from}T00:00:00.000Z`)
      if (Number.isNaN(date.getTime())) return NextResponse.json({ error: "Invalid start date." }, { status: 400 })
      createdAt.$gte = date
    }
    if (to) {
      const date = new Date(`${to}T23:59:59.999Z`)
      if (Number.isNaN(date.getTime())) return NextResponse.json({ error: "Invalid end date." }, { status: 400 })
      createdAt.$lte = date
    }
    filter.created_at = createdAt
  }

  try {
    const page = Math.max(1, Number.parseInt(params.get("page") || "1", 10) || 1)
    const limit = 50
    const db = await getDatabase()
    const payments = await db.collection(SUBSCRIPTION_COLLECTIONS.payments)
      .find(filter, { projection: {
        _id: 1, agent_id: 1, plan_id: 1, plan_code: 1, plan_name: 1, amount: 1, amount_paise: 1, currency: 1,
        status: 1, provider_order_id: 1, provider_reference: 1, provider_payment_id: 1, provider_payment_status: 1,
        verified_at: 1, created_at: 1, updated_at: 1,
      } })
      .sort({ created_at: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray()
    const total = await db.collection(SUBSCRIPTION_COLLECTIONS.payments).countDocuments(filter)
    const userIds = payments.map((payment) => payment.agent_id).filter((id) => id instanceof ObjectId || (typeof id === "string" && ObjectId.isValid(id)))
    const users = await db.collection("users").find({ _id: { $in: userIds } }, {
      projection: { username: 1, email: 1, phone_number: 1 },
    }).toArray()
    const userMap = new Map(users.map((user) => [String(user._id), user]))

    return NextResponse.json({
      payments: payments.map((payment) => {
        const user = userMap.get(String(payment.agent_id))
        return {
          id: String(payment._id),
          customer: user ? { name: user.username || "Associate", email: user.email || "" } : { name: "Unknown associate", email: "" },
          purchaseType: "Subscription",
          product: payment.plan_name || payment.plan_code || "Plan",
          planCode: payment.plan_code || "",
          amount: payment.amount,
          amountPaise: payment.amount_paise,
          currency: payment.currency,
          status: payment.status,
          orderId: payment.provider_order_id || "",
          paymentId: payment.provider_payment_id || payment.provider_reference || "",
          gatewayStatus: payment.provider_payment_status || "",
          verifiedAt: payment.verified_at || null,
          createdAt: payment.created_at,
        }
      }),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    })
  } catch (error) {
    console.error("[admin/payments] Failed to list payments:", error instanceof Error ? error.name : "unknown")
    return NextResponse.json({ error: "Could not load payment history." }, { status: 500 })
  }
}
