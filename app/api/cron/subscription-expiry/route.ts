import { NextResponse, type NextRequest } from "next/server"
import { getDatabase } from "@/lib/mongodb"
import { isAuthorizedCronRequest } from "@/lib/cron-auth"
import { SUBSCRIPTION_COLLECTIONS } from "@/lib/agent-subscriptions"
import { createUserNotification } from "@/lib/notifications"

export const dynamic = "force-dynamic"

const REMINDER_WINDOW_DAYS = 3

export async function GET(request: NextRequest) {
  if (!isAuthorizedCronRequest(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const db = await getDatabase()
  const now = new Date()
  const windowEnd = new Date(now.getTime() + REMINDER_WINDOW_DAYS * 24 * 60 * 60 * 1000)

  const expiring = await db
    .collection(SUBSCRIPTION_COLLECTIONS.subscriptions)
    .find({ status: "active", expires_at: { $gt: now, $lte: windowEnd } })
    .project({ agent_id: 1, expires_at: 1 })
    .limit(500)
    .toArray()

  let reminded = 0
  for (const subscription of expiring) {
    const expiresAt = new Date(subscription.expires_at as Date)
    // One reminder per subscription and expiry date, so reruns of the job never repeat it.
    await createUserNotification(db, String(subscription.agent_id), {
      eventId: `${String(subscription._id)}:${expiresAt.toISOString().slice(0, 10)}`,
      type: "subscription_expiring",
      title: "Your subscription is expiring soon",
      description: `Your plan expires on ${expiresAt.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}. Renew to keep your listings active.`,
      href: "/associate/subscription",
    })
    reminded += 1
  }

  return NextResponse.json({ checked: expiring.length, reminded })
}
