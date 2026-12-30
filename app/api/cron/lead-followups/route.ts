import { NextResponse, type NextRequest } from "next/server"
import { getDatabase } from "@/lib/mongodb"
import { isAuthorizedCronRequest } from "@/lib/cron-auth"
import { createUserNotification } from "@/lib/notifications"
import { OPEN_LEAD_STATUSES, endOfTodayIST } from "@/lib/lead-followups"

export const dynamic = "force-dynamic"

const OVERDUE_LOOKBACK_DAYS = 14

export async function GET(request: NextRequest) {
  if (!isAuthorizedCronRequest(request.headers.get("authorization"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const db = await getDatabase()
  const now = new Date()
  const lookbackStart = new Date(now.getTime() - OVERDUE_LOOKBACK_DAYS * 24 * 60 * 60 * 1000)

  const due = await db
    .collection("leads")
    .find({
      status: { $in: [...OPEN_LEAD_STATUSES] },
      next_follow_up: { $gte: lookbackStart, $lte: endOfTodayIST(now) },
    })
    .project({ name: 1, assigned_to: 1, property_owner_id: 1, next_follow_up: 1 })
    .limit(500)
    .toArray()

  let reminded = 0
  for (const lead of due) {
    const recipient = lead.assigned_to || lead.property_owner_id
    if (!recipient) continue

    const dueAt = new Date(lead.next_follow_up as Date)
    // One reminder per lead and scheduled time; rescheduling a follow-up produces a fresh reminder.
    await createUserNotification(db, String(recipient), {
      eventId: `${String(lead._id)}:${dueAt.toISOString()}`,
      type: "follow_up_reminder",
      title: dueAt.getTime() < now.getTime() ? "Follow-up overdue" : "Follow-up due today",
      description: `Follow up with ${String(lead.name || "a lead").slice(0, 80)}.`,
      href: "/associate/leads",
    })
    reminded += 1
  }

  return NextResponse.json({ checked: due.length, reminded })
}
