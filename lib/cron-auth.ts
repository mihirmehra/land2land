import { timingSafeEqual } from "node:crypto"

/** Verifies the `Authorization: Bearer <CRON_SECRET>` header Vercel Cron sends. Fails closed when the secret is unset. */
export function isAuthorizedCronRequest(authorizationHeader: string | null, secret = process.env.CRON_SECRET): boolean {
  if (!secret || !authorizationHeader) return false
  const expected = Buffer.from(`Bearer ${secret}`)
  const received = Buffer.from(authorizationHeader)
  return expected.length === received.length && timingSafeEqual(expected, received)
}
