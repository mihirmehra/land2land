import type { ClientSession, Db, Document } from "mongodb"
import { getSafeInternalHref } from "@/lib/safe-internal-href"
import { sendPushNotification } from "@/lib/push"

export const NOTIFICATIONS_COLLECTION = "notifications"

export type NotificationType =
  | "listing_submitted"
  | "listing_assigned"
  | "listing_reviewed"
  | "listing_status_updated"
  | "enquiry_received"
  | "buyer_message_received"
  | "buyer_message_reply"
  | "reward_credited"
  | "welcome_credits_unlocked"
  | "subscription_payment_success"
  | "subscription_expiring"
  | "follow_up_reminder"
  | "saved_search_match"
  | "site_visit_update"
  | "showcase_submitted"
  | "showcase_published"
  | "showcase_approved"
  | "showcase_changes_requested"
  | "showcase_rejected"
  | "showcase_suspended"
  | "showcase_reactivated"
  | "showcase_archived"

export interface CreateNotificationInput {
  eventId: string
  type: NotificationType
  title: string
  description: string
  href: string
}

export interface NotificationRecord extends Document {
  _id: string
  user_id: string
  type: NotificationType
  title: string
  description: string
  href: string
  created_at: Date
  read_at: Date | null
}

export function getNotificationCollection(db: Db) {
  return db.collection<NotificationRecord>(NOTIFICATIONS_COLLECTION)
}

let notificationIndexesPromise: Promise<void> | null = null

export async function ensureNotificationIndexes(db: Db) {
  if (!notificationIndexesPromise) {
    notificationIndexesPromise = Promise.all([
      getNotificationCollection(db).createIndex(
        { user_id: 1, created_at: -1 },
        { name: "user_notification_timeline" },
      ),
      getNotificationCollection(db).createIndex(
        { user_id: 1, read_at: 1, created_at: -1 },
        { name: "user_notification_unread" },
      ),
    ])
      .then(() => undefined)
      .catch((error) => {
        notificationIndexesPromise = null
        throw error
      })
  }

  await notificationIndexesPromise
}

export async function createUserNotification(
  db: Db,
  userId: string,
  input: CreateNotificationInput,
  session?: ClientSession,
) {
  if (!userId || !input.eventId) return
  if (!session) await ensureNotificationIndexes(db)

  const safeHref = getSafeInternalHref(input.href)
  const notificationId = `${input.type}:${userId}:${input.eventId}`

  const result = await getNotificationCollection(db).updateOne(
    { _id: notificationId },
    {
      $setOnInsert: {
        user_id: userId,
        type: input.type,
        title: input.title.trim().slice(0, 160),
        description: input.description.trim().slice(0, 500),
        href: safeHref,
        created_at: new Date(),
        read_at: null,
      },
    },
    { upsert: true, ...(session ? { session } : {}) },
  )

  // Push only for a newly created record, so webhook retries cannot send duplicates.
  // Inside a transaction the record may still roll back, so those callers do not push.
  if (result.upsertedCount === 1 && !session) {
    await sendPushNotification(db, userId, { type: input.type, href: safeHref })
  }
}

export async function notifyRoleUsers(
  db: Db,
  role: "admin" | "associate" | "customer",
  input: CreateNotificationInput,
) {
  const recipients = await db.collection("users").find(
    { user_type: role },
    { projection: { _id: 1 } },
  ).toArray()

  await Promise.all(
    recipients.map((recipient) => createUserNotification(db, String(recipient._id), input)),
  )
}
