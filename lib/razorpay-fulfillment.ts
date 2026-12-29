import { ObjectId, type Db } from "mongodb"
import { assignAgentPlan, SUBSCRIPTION_COLLECTIONS } from "@/lib/agent-subscriptions"
import { issueInvoiceForPayment } from "@/lib/invoices"
import { getRazorpayPayment } from "@/lib/razorpay"
import { createUserNotification } from "@/lib/notifications"

export async function fulfillRazorpaySubscriptionPayment(input: {
  db: Db
  paymentRecord: Record<string, any>
  paymentId: string
}) {
  const { db, paymentRecord, paymentId } = input
  if (!ObjectId.isValid(String(paymentRecord.agent_id)) || !ObjectId.isValid(String(paymentRecord._id))) {
    throw new Error("Payment record is invalid.")
  }
  if (paymentRecord.provider !== "razorpay" || !paymentRecord.provider_order_id) {
    throw new Error("Payment record is not linked to a Razorpay order.")
  }

  const gatewayPayment = await getRazorpayPayment(paymentId)
  if (
    gatewayPayment.id !== paymentId ||
    gatewayPayment.order_id !== paymentRecord.provider_order_id ||
    gatewayPayment.status !== "captured" ||
    gatewayPayment.amount !== paymentRecord.amount_paise ||
    gatewayPayment.currency !== paymentRecord.currency
  ) {
    throw Object.assign(new Error("The captured payment does not match this Land2Land order."), { status: 400 })
  }

  try {
    await assignAgentPlan({
      agentId: new ObjectId(paymentRecord.agent_id).toHexString(),
      planCode: paymentRecord.plan_code,
      actorId: new ObjectId(paymentRecord.agent_id),
      note: `Paid Razorpay order ${paymentRecord.provider_order_id}`,
      paymentId: new ObjectId(paymentRecord._id).toHexString(),
      providerReference: paymentId,
    })
  } catch (error) {
    // A captured payment that cannot be activated must be visible to administrators, not silently retried.
    await db.collection(SUBSCRIPTION_COLLECTIONS.payments).updateOne(
      { _id: new ObjectId(paymentRecord._id), status: "pending" },
      {
        $set: {
          fulfillment_error: {
            code: (error as { code?: string })?.code || "FULFILLMENT_FAILED",
            message: error instanceof Error ? error.message.slice(0, 300) : "unknown",
            provider_payment_id: paymentId,
            at: new Date(),
          },
          updated_at: new Date(),
        },
      },
    ).catch(() => undefined)
    throw error
  }

  await db.collection(SUBSCRIPTION_COLLECTIONS.payments).updateOne(
    { _id: new ObjectId(paymentRecord._id), provider: "razorpay", provider_order_id: paymentRecord.provider_order_id },
    {
      $set: {
        provider_payment_id: paymentId,
        provider_payment_status: gatewayPayment.status,
        updated_at: new Date(),
      },
    },
  )

  // The payment id is the event id, so verify and webhook paths create (and push) at most one notification.
  try {
    await createUserNotification(db, new ObjectId(paymentRecord.agent_id).toHexString(), {
      eventId: new ObjectId(paymentRecord._id).toHexString(),
      type: "subscription_payment_success",
      title: "Subscription payment successful",
      description: "Your payment was received and your plan is active.",
      href: "/associate/subscription",
    })
  } catch (error) {
    console.error("[razorpay-fulfillment] Payment notification skipped:", error instanceof Error ? error.message : "unknown")
  }

  // Payment and plan activation are already committed; an invoice problem must not undo them.
  // Missing invoices are issued on demand the next time the associate opens billing history.
  try {
    await issueInvoiceForPayment(db, new ObjectId(paymentRecord._id))
  } catch (error) {
    console.error("[razorpay-fulfillment] Invoice issuance deferred:", error instanceof Error ? error.message : "unknown")
  }

  return { payment: gatewayPayment }
}
