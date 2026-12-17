import { createHmac, timingSafeEqual } from "node:crypto"
import Razorpay from "razorpay"

export function getRazorpayCredentials() {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim()
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim()
  if (!keyId || !keySecret) return null
  return { keyId, keySecret }
}

function getRazorpayClient() {
  const credentials = getRazorpayCredentials()
  if (!credentials) throw new Error("Razorpay credentials are not configured.")
  return new Razorpay({ key_id: credentials.keyId, key_secret: credentials.keySecret })
}

export async function createRazorpayOrder(input: {
  amountPaise: number
  currency: string
  receipt: string
  notes: Record<string, string>
}) {
  const result = await getRazorpayClient().orders.create({
    amount: input.amountPaise,
    currency: input.currency,
    receipt: input.receipt,
    notes: input.notes,
  })
  if (!result.id || result.amount !== input.amountPaise || result.currency !== input.currency) {
    throw new Error("Razorpay could not create the order.")
  }
  return result
}

export async function getRazorpayPayment(paymentId: string) {
  const result = await getRazorpayClient().payments.fetch(paymentId)
  if (!result.id || !result.order_id) throw new Error("Razorpay payment could not be verified.")
  return result
}

function safeHexHmac(secret: string | undefined, message: string, signature: string) {
  if (!secret || !/^[a-f\d]{64}$/i.test(signature)) return false
  const expected = createHmac("sha256", secret).update(message).digest()
  const received = Buffer.from(signature, "hex")
  return received.length === expected.length && timingSafeEqual(received, expected)
}

export function verifyRazorpayCheckoutSignature(orderId: string, paymentId: string, signature: string) {
  const credentials = getRazorpayCredentials()
  return safeHexHmac(credentials?.keySecret, `${orderId}|${paymentId}`, signature)
}

export function verifyRazorpayWebhookSignature(rawBody: string, signature: string) {
  return safeHexHmac(process.env.RAZORPAY_WEBHOOK_SECRET?.trim(), rawBody, signature)
}
