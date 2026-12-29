import type { Db } from "mongodb"
import { getSafeInternalHref } from "@/lib/safe-internal-href"

const ONESIGNAL_NOTIFICATIONS_URL = "https://api.onesignal.com/notifications"
// Public app id, already shipped to browsers by the web SDK initialiser.
const DEFAULT_ONESIGNAL_APP_ID = "00bf76a8-4e68-4ede-9465-b00bbfa0c3fc"
const REQUEST_TIMEOUT_MS = 4000

export interface PushPayload {
  /** Notification type; used to pick generic copy so no personal data leaves the server in a push. */
  type: string
  /** Internal path to open. Validated again here before it is sent. */
  href: string
  /** Optional short title. Falls back to generic copy for the type. */
  title?: string
}

export type PushResult =
  | { status: "sent"; recipients: number }
  | { status: "skipped"; reason: "not_configured" | "preference_off" | "no_subscription" | "invalid_user" }
  | { status: "failed"; reason: string }

const GENERIC_COPY: Record<string, { title: string; body: string }> = {
  enquiry_received: { title: "New enquiry", body: "You have a new property enquiry. Tap to view it." },
  listing_assigned: { title: "New lead assigned", body: "A new lead has been assigned to you." },
  listing_reviewed: { title: "Listing review update", body: "Your listing has been reviewed. Tap to see the result." },
  listing_status_updated: { title: "Listing status updated", body: "The status of your listing has changed." },
  listing_submitted: { title: "Listing submitted", body: "Your listing was submitted for review." },
  buyer_message_received: { title: "New message", body: "You have a new message." },
  buyer_message_reply: { title: "New reply", body: "You have a reply to your message." },
  reward_credited: { title: "Reward credited", body: "A reward has been added to your account." },
  welcome_credits_unlocked: { title: "Free credits unlocked", body: "Your welcome listing credits are ready." },
  subscription_payment_success: { title: "Payment successful", body: "Your subscription payment was received." },
  subscription_expiring: { title: "Subscription expiring soon", body: "Your subscription is about to expire. Renew to keep listing." },
  follow_up_reminder: { title: "Follow-up reminder", body: "You have a lead follow-up due." },
  showcase_submitted: { title: "Showcase submitted", body: "Your showcase is awaiting review." },
  showcase_published: { title: "Showcase published", body: "Your showcase is live." },
  showcase_approved: { title: "Showcase approved", body: "Your showcase has been approved." },
  showcase_changes_requested: { title: "Showcase changes requested", body: "Changes were requested on your showcase." },
  showcase_rejected: { title: "Showcase not approved", body: "Your showcase was not approved." },
  showcase_suspended: { title: "Showcase suspended", body: "Your showcase has been suspended." },
  showcase_reactivated: { title: "Showcase reactivated", body: "Your showcase is live again." },
  showcase_archived: { title: "Showcase archived", body: "Your showcase has been archived." },
}

const FALLBACK_COPY = { title: "Land2Land", body: "You have a new notification." }

export function getPushCopy(type: string) {
  return GENERIC_COPY[type] ?? FALLBACK_COPY
}

function getAppBaseUrl() {
  const raw = process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_BASE_URL || ""
  return raw.replace(/\/+$/, "")
}

/** Build the OneSignal REST request body. Exported so it can be tested without network access. */
export function buildOneSignalBody(userId: string, payload: PushPayload, appId: string, baseUrl = getAppBaseUrl()) {
  const href = getSafeInternalHref(payload.href)
  const copy = getPushCopy(payload.type)
  const body: Record<string, unknown> = {
    app_id: appId,
    target_channel: "push",
    include_aliases: { external_id: [userId] },
    headings: { en: copy.title },
    contents: { en: copy.body },
    data: { href, type: payload.type },
  }
  if (baseUrl) body.url = `${baseUrl}${href}`
  return body
}

/** Never log a full user id. */
function maskId(userId: string) {
  return `…${userId.slice(-6)}`
}

async function pushAllowed(db: Db, userId: string) {
  const { ObjectId } = await import("mongodb")
  if (!ObjectId.isValid(userId)) return false
  const user = await db
    .collection("users")
    .findOne({ _id: new ObjectId(userId) } as never, { projection: { notification_preferences: 1 } })
  const prefs = (user as { notification_preferences?: { push?: boolean } } | null)?.notification_preferences
  return prefs?.push !== false
}

/**
 * Send a push notification to every device registered under the user's OneSignal external id.
 * Never throws: in-app notifications must keep working when push is unavailable.
 */
export async function sendPushNotification(
  db: Db,
  userId: string,
  payload: PushPayload,
  fetchImpl: typeof fetch = fetch,
): Promise<PushResult> {
  try {
    const apiKey = process.env.ONESIGNAL_REST_API_KEY
    if (!apiKey) return { status: "skipped", reason: "not_configured" }
    if (!userId) return { status: "skipped", reason: "invalid_user" }
    if (!(await pushAllowed(db, userId))) return { status: "skipped", reason: "preference_off" }

    const appId = process.env.ONESIGNAL_APP_ID || DEFAULT_ONESIGNAL_APP_ID
    const response = await fetchImpl(ONESIGNAL_NOTIFICATIONS_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Key ${apiKey}` },
      body: JSON.stringify(buildOneSignalBody(userId, payload, appId)),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })

    const result = (await response.json().catch(() => ({}))) as {
      id?: string
      recipients?: number
      errors?: unknown
    }
    const errorText = JSON.stringify(result.errors ?? "")

    // OneSignal answers 200 with an error when the alias has no subscribed device (expired, uninstalled or logged out).
    if (/not subscribed|invalid_aliases|No users with this external/i.test(errorText)) {
      console.log("[push] skipped", { user: maskId(userId), type: payload.type, reason: "no_subscription" })
      return { status: "skipped", reason: "no_subscription" }
    }
    if (!response.ok || !result.id) {
      console.log("[push] failed", { user: maskId(userId), type: payload.type, http: response.status })
      return { status: "failed", reason: `http_${response.status}` }
    }

    console.log("[push] sent", { user: maskId(userId), type: payload.type, recipients: result.recipients ?? null })
    return { status: "sent", recipients: result.recipients ?? 0 }
  } catch (error) {
    const reason = error instanceof Error ? error.name : "unknown"
    console.log("[push] failed", { user: maskId(userId), type: payload.type, reason })
    return { status: "failed", reason }
  }
}
