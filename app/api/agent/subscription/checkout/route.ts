import { randomUUID } from "node:crypto"
import { NextResponse } from "next/server"
import { getCurrentUser } from "@/lib/auth"
import { getDatabase } from "@/lib/mongodb"
import { ensureAgentSubscriptionIndexes, SUBSCRIPTION_COLLECTIONS } from "@/lib/agent-subscriptions"
import { createRazorpayOrder, getRazorpayCredentials } from "@/lib/razorpay"
import { enforceRateLimit, RATE_LIMIT_PRESETS } from "@/lib/rate-limit"

export const dynamic = "force-dynamic"
export const revalidate = 0
export const runtime = "nodejs"
// Razorpay rejects some non-Indian server IPs with "Access Denied"; run this route from Mumbai.
export const preferredRegion = "bom1"

const CUSTOMER_PAYMENT_ERROR =
  "We couldn't process your payment request right now. Please try again in a few moments. If the problem continues, please contact support."

function safeErrorDetails(error: unknown, credentials: ReturnType<typeof getRazorpayCredentials>) {
  const providerError = error && typeof error === "object" ? error as {
    code?: unknown
    statusCode?: unknown
    description?: unknown
    error?: { code?: unknown; description?: unknown; field?: unknown } | null
  } : null
  const providerCode = providerError?.error?.code ?? providerError?.code
  const providerDescription = providerError?.error?.description ?? providerError?.description
  const providerField = providerError?.error?.field
  return {
    errorName: error instanceof Error ? error.name : "unknown",
    errorCode: typeof providerCode === "string" && /^[A-Z0-9_]{1,64}$/.test(providerCode) ? providerCode : null,
    statusCode: typeof providerError?.statusCode === "number" ? providerError.statusCode : null,
    providerField: typeof providerField === "string" && /^[A-Za-z0-9_.-]{1,64}$/.test(providerField) ? providerField : null,
    providerDescription: safeProviderDescription(providerDescription, credentials),
    stack: error instanceof Error ? redactStack(error.stack || error.message, credentials) : null,
  }
}

function safeProviderDescription(value: unknown, credentials: ReturnType<typeof getRazorpayCredentials>) {
  if (typeof value !== "string") return null
  return redactStack(value, credentials)
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[REDACTED_EMAIL]")
    .replace(/\b[a-f\d]{24}\b/gi, "[REDACTED_ID]")
    .replace(/\b\+?\d[\d\s().-]{7,}\d\b/g, "[REDACTED_PHONE]")
    .slice(0, 500)
}

function redactStack(stack: string, credentials: ReturnType<typeof getRazorpayCredentials>) {
  let sanitized = stack
  for (const secret of [credentials?.keyId, credentials?.keySecret, process.env.RAZORPAY_WEBHOOK_SECRET?.trim()]) {
    if (secret) sanitized = sanitized.replaceAll(secret, "[REDACTED]")
  }
  return sanitized
    .replace(/(mongodb(?:\+srv)?:\/\/)[^\s/@:]+:[^\s/@]+@/gi, "$1[REDACTED]@")
    .replace(/\bBearer\s+[A-Za-z0-9._~-]+/gi, "Bearer [REDACTED]")
    .replace(/((?:secret|password|token)\s*[:=]\s*)("[^"]*"|'[^']*'|[^\s,]+)/gi, "$1[REDACTED]")
}

function logCheckout(event: string, details: Record<string, unknown>) {
  console.info("[agent/subscription/checkout]", { event, ...details })
}

function logUnexpectedFailure(stage: string, requestId: string, error: unknown, credentials: ReturnType<typeof getRazorpayCredentials>) {
  console.error("[agent/subscription/checkout]", {
    event: "checkout_failed",
    requestId,
    stage,
    ...safeErrorDetails(error, credentials),
  })
}

export async function POST(request: Request) {
  const requestId = randomUUID()
  let stage = "authentication"
  let associateId: string | null = null
  let planCode: string | null = null
  let paymentId: string | null = null
  let credentials: ReturnType<typeof getRazorpayCredentials> = null

  logCheckout("checkout_request_received", { requestId })

  try {
    const user = await getCurrentUser()
    if (!user || user.user_type !== "associate") {
      logCheckout("authentication_failed", { requestId })
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }
    associateId = user._id.toHexString()
    logCheckout("associate_authenticated", { requestId, associateId })

    const limited = await enforceRateLimit(request, RATE_LIMIT_PRESETS.checkout, { identifier: associateId })
    if (limited) return limited

    credentials = getRazorpayCredentials()
    logCheckout("credentials_checked", {
      requestId,
      keyIdPresent: Boolean(credentials?.keyId),
      keySecretPresent: Boolean(credentials?.keySecret),
    })
    if (!credentials) {
      console.error("[agent/subscription/checkout]", { event: "razorpay_credentials_missing", requestId })
      return NextResponse.json({ code: "PAYMENT_UNAVAILABLE", error: CUSTOMER_PAYMENT_ERROR, requestId }, { status: 503 })
    }

    stage = "request_validation"
    let body: Record<string, unknown>
    try {
      const parsed: unknown = await request.json()
      body = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {}
    } catch {
      logCheckout("request_validation_failed", { requestId, reason: "invalid_json" })
      return NextResponse.json({ error: "Checkout request must contain valid JSON." }, { status: 400 })
    }
    planCode = typeof body.planCode === "string" ? body.planCode.trim() : ""
    if (!/^(starter|growth|pro|business|premium|enterprise|basic|standard|professional)$/.test(planCode)) {
      logCheckout("request_validation_failed", { requestId, planCode: planCode || null, reason: "unsupported_plan_code" })
      return NextResponse.json({ error: "Choose a valid paid plan." }, { status: 400 })
    }
    logCheckout("request_validated", { requestId, planCode })

    stage = "database_connection"
    const db = await getDatabase()
    stage = "subscription_indexes"
    await ensureAgentSubscriptionIndexes(db)

    stage = "plan_lookup"
    const plan = await db.collection(SUBSCRIPTION_COLLECTIONS.plans).findOne({
      plan_code: planCode,
      status: "active",
      purchase_enabled: true,
    })
    if (!plan) {
      logCheckout("plan_validation_failed", { requestId, planCode, reason: "not_active_or_purchase_disabled" })
      return NextResponse.json({ error: "This plan is not currently available for online purchase." }, { status: 400 })
    }

    const price = Number(plan.price_amount)
    const currency = typeof plan.currency === "string" ? plan.currency : "INR"
    const amountPaise = Math.round(price * 100)
    const supportedCycles = ["monthly", "quarterly", "half_yearly", "yearly", "custom"]
    const validQuota = plan.unlimited_listings === true
      || (Number.isSafeInteger(Number(plan.publishing_limit)) && Number(plan.publishing_limit) >= 0)
    const validDuration = plan.billing_cycle === "custom"
      ? Number.isSafeInteger(Number(plan.duration_days)) && Number(plan.duration_days) > 0
      : supportedCycles.includes(plan.billing_cycle)
        && (plan.duration_days == null || (Number.isSafeInteger(Number(plan.duration_days)) && Number(plan.duration_days) > 0))
    const validPrice = Number.isFinite(price) && price > 0
      && Number.isSafeInteger(amountPaise) && amountPaise >= 100
      && Math.abs(amountPaise / 100 - price) <= 0.000001
    if (!validPrice || currency !== "INR" || !validQuota || !validDuration) {
      logCheckout("plan_validation_failed", {
        requestId,
        planCode,
        validPrice,
        validCurrency: currency === "INR",
        validQuota,
        validDuration,
      })
      return NextResponse.json({ error: "The plan price, currency, quota, or duration is not configured for payment." }, { status: 400 })
    }
    logCheckout("plan_validated", { requestId, planCode, amountPaise, currency })

    stage = "current_subscription_check"
    const currentSubscription = await db.collection(SUBSCRIPTION_COLLECTIONS.subscriptions).findOne(
      { agent_id: user._id, status: "active" },
      { sort: { created_at: -1 } },
    )
    const currentExpiry = currentSubscription?.expires_at ? new Date(currentSubscription.expires_at).getTime() : null
    const currentStillValid = currentSubscription && (currentExpiry === null || currentExpiry > Date.now())
    if (currentStillValid && currentSubscription.plan_code === plan.plan_code) {
      logCheckout("plan_validation_failed", { requestId, planCode, reason: "already_on_plan" })
      return NextResponse.json({
        code: "ALREADY_ON_PLAN",
        error: `You are already on the ${plan.name} plan. Choose a different plan to upgrade.`,
        requestId,
      }, { status: 409 })
    }

    stage = "legacy_order_cleanup"
    await db.collection(SUBSCRIPTION_COLLECTIONS.payments).updateMany(
      { provider_order_id: { $type: "null" } },
      { $unset: { provider_order_id: "" } },
    )

    stage = "pending_payment_creation"
    const now = new Date()
    const paymentInsert = await db.collection(SUBSCRIPTION_COLLECTIONS.payments).insertOne({
      agent_id: user._id,
      plan_id: plan._id,
      plan_code: plan.plan_code,
      plan_name: plan.name,
      amount: price,
      currency,
      amount_paise: amountPaise,
      provider: "razorpay",
      status: "pending",
      idempotency_key: randomUUID(),
      created_at: now,
      updated_at: now,
    })
    paymentId = paymentInsert.insertedId.toHexString()
    const receipt = `l2l_${paymentId}`
    logCheckout("pending_payment_created", { requestId, associateId, planCode, paymentRecordId: paymentId })

    stage = "razorpay_order_creation"
    let order: Awaited<ReturnType<typeof createRazorpayOrder>>
    try {
      logCheckout("razorpay_order_request_started", { requestId, paymentRecordId: paymentId, amountPaise, currency })
      order = await createRazorpayOrder({
        amountPaise,
        currency,
        receipt,
        notes: { associate_id: associateId, plan_code: planCode, payment_record_id: paymentId },
      })
      logCheckout("razorpay_order_created", {
        requestId,
        paymentRecordId: paymentId,
        razorpayOrderId: order.id,
        amountPaise: order.amount,
        currency: order.currency,
      })
    } catch (orderError) {
      const orderErrorDetails = safeErrorDetails(orderError, credentials)
      const keyMode = credentials.keyId.startsWith("rzp_live_") ? "live" : credentials.keyId.startsWith("rzp_test_") ? "test" : "unknown"
      console.error("[agent/subscription/checkout]", {
        event: "razorpay_order_creation_failed",
        requestId,
        stage,
        paymentRecordId: paymentId,
        keyMode,
        likelyCredentialProblem: orderErrorDetails.statusCode === 401,
        ...orderErrorDetails,
      })
      try {
        const failureUpdate = await db.collection(SUBSCRIPTION_COLLECTIONS.payments).updateOne(
          { _id: paymentInsert.insertedId, agent_id: user._id, status: "pending" },
          { $set: { status: "failed", failure_reason: "order_creation_failed", updated_at: new Date() } },
        )
        logCheckout("pending_payment_marked_failed", {
          requestId,
          paymentRecordId: paymentId,
          matchedCount: failureUpdate.matchedCount,
          modifiedCount: failureUpdate.modifiedCount,
        })
      } catch (paymentUpdateError) {
        logUnexpectedFailure("mark_payment_failed_after_order_error", requestId, paymentUpdateError, credentials)
      }
      return NextResponse.json({
        code: "PAYMENT_START_FAILED",
        error: CUSTOMER_PAYMENT_ERROR,
        requestId,
      }, { status: 502 })
    }

    stage = "provider_order_persistence"
    try {
      const orderUpdate = await db.collection(SUBSCRIPTION_COLLECTIONS.payments).updateOne(
        { _id: paymentInsert.insertedId, agent_id: user._id, status: "pending" },
        { $set: { provider_order_id: order.id, provider_receipt: receipt, updated_at: new Date() } },
      )
      if (orderUpdate.matchedCount !== 1) {
        throw new Error("Pending payment record was not available to store the Razorpay order ID.")
      }
      logCheckout("provider_order_persisted", { requestId, paymentRecordId: paymentId, razorpayOrderId: order.id })
    } catch (persistenceError) {
      logUnexpectedFailure(stage, requestId, persistenceError, credentials)
      try {
        const failureUpdate = await db.collection(SUBSCRIPTION_COLLECTIONS.payments).updateOne(
          { _id: paymentInsert.insertedId, status: "pending" },
          { $set: { status: "failed", failure_reason: "order_persistence_failed", updated_at: new Date() } },
        )
        logCheckout("payment_cleanup_after_order_persistence_failure", {
          requestId,
          paymentRecordId: paymentId,
          razorpayOrderId: order.id,
          matchedCount: failureUpdate.matchedCount,
          modifiedCount: failureUpdate.modifiedCount,
        })
      } catch (cleanupError) {
        logUnexpectedFailure("cleanup_after_order_persistence_failure", requestId, cleanupError, credentials)
      }
      return NextResponse.json({ code: "PAYMENT_START_FAILED", error: CUSTOMER_PAYMENT_ERROR, requestId }, { status: 500 })
    }

    logCheckout("checkout_ready", { requestId, paymentRecordId: paymentId, razorpayOrderId: order.id })
    return NextResponse.json({
      keyId: credentials.keyId,
      order: { id: order.id, amount: order.amount, currency: order.currency },
      plan: { name: plan.name, description: plan.description || "Land2Land associate subscription" },
      prefill: { name: user.username || "", email: user.email || "", contact: user.phone_number || "" },
    })
  } catch (error) {
    logUnexpectedFailure(stage, requestId, error, credentials)
    return NextResponse.json({ code: "PAYMENT_START_FAILED", error: CUSTOMER_PAYMENT_ERROR, requestId }, { status: 500 })
  }
}
