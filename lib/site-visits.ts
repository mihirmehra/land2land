import { ObjectId, type Db } from "mongodb"
import { createUserNotification, notifyRoleUsers, type NotificationType } from "@/lib/notifications"

export const SITE_VISITS_COLLECTION = "site_visits"

// All slots are interpreted in IST. India has no DST, so a fixed offset is exact.
export const SITE_VISIT_TIME_ZONE = "Asia/Kolkata"
const IST_OFFSET_MINUTES = 330

export const SITE_VISIT_SLOTS = ["10:00", "11:00", "12:00", "13:00", "15:00", "16:00", "17:00"] as const
export type SiteVisitSlot = (typeof SITE_VISIT_SLOTS)[number]

// A new booking starts as "pending_review": only the buyer and admins can see it. An admin approving it moves it to
// "requested", which is what the associate sees as a new request.
export const SITE_VISIT_STATUSES = [
  "pending_review",
  "requested",
  "confirmed",
  "rescheduled",
  "cancelled",
  "completed",
  "rejected",
] as const
export type SiteVisitStatus = (typeof SITE_VISIT_STATUSES)[number]

// Statuses that hold a slot. Used for the unique double-booking index.
export const ACTIVE_VISIT_STATUSES: readonly SiteVisitStatus[] = ["pending_review", "requested", "confirmed", "rescheduled"]

// Statuses the associate may see and act on. Anything before admin approval stays hidden from them.
export const ASSOCIATE_VISIBLE_STATUSES: readonly SiteVisitStatus[] = [
  "requested",
  "confirmed",
  "rescheduled",
  "cancelled",
  "completed",
]

export const MIN_LEAD_HOURS = 12
export const MAX_ADVANCE_DAYS = 30
export const MAX_VISIT_NOTE_LENGTH = 500

export type VisitActor = "buyer" | "associate" | "admin"
export type VisitAction = "approve" | "reject" | "confirm" | "propose" | "accept" | "cancel" | "complete"
export const MAX_REJECTION_REASON_LENGTH = 300

export interface SiteVisit {
  _id: ObjectId
  property_id: string
  property_name: string
  property_slug?: string
  buyer_id: string
  buyer_name: string
  buyer_phone?: string
  associate_id: string | null
  note?: string
  scheduled_at: Date
  status: SiteVisitStatus
  active: boolean
  proposed_by?: VisitActor
  reviewed_by?: string
  reviewed_at?: Date
  rejection_reason?: string
  history: Array<{ status: SiteVisitStatus; at: Date; actor: VisitActor | "system"; scheduled_at: Date }>
  created_at: Date
  updated_at: Date
}

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

export function slotToUtc(date: string, slot: string): Date | null {
  const match = DATE_PATTERN.exec(date)
  if (!match || !(SITE_VISIT_SLOTS as readonly string[]).includes(slot)) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const [hour, minute] = slot.split(":").map(Number)

  const check = new Date(Date.UTC(year, month - 1, day))
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null

  return new Date(Date.UTC(year, month - 1, day, hour, minute) - IST_OFFSET_MINUTES * 60_000)
}

export function formatVisitDate(date: Date | string): string {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: SITE_VISIT_TIME_ZONE,
  }).format(new Date(date))
}

export type SlotValidation = { ok: true; scheduledAt: Date } | { ok: false; error: string }

export function validateVisitSlot(date: unknown, slot: unknown, now: Date = new Date()): SlotValidation {
  if (typeof date !== "string" || typeof slot !== "string") return { ok: false, error: "Choose a date and time slot." }
  const scheduledAt = slotToUtc(date, slot)
  if (!scheduledAt) return { ok: false, error: "That date or time slot is not valid." }
  if (scheduledAt.getTime() < now.getTime() + MIN_LEAD_HOURS * 3_600_000) {
    return { ok: false, error: `Visits must be requested at least ${MIN_LEAD_HOURS} hours ahead.` }
  }
  if (scheduledAt.getTime() > now.getTime() + MAX_ADVANCE_DAYS * 86_400_000) {
    return { ok: false, error: `Visits can only be booked up to ${MAX_ADVANCE_DAYS} days ahead.` }
  }
  return { ok: true, scheduledAt }
}

export function sanitizeVisitNote(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, MAX_VISIT_NOTE_LENGTH)
  return cleaned || undefined
}

export function sanitizeVisitPhone(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined
  const digits = value.replace(/[^\d+]/g, "")
  return /^\+?\d{10,15}$/.test(digits) ? digits : undefined
}

export type TransitionResult =
  | { ok: true; next: SiteVisitStatus; needsSlot: boolean }
  | { ok: false; error: string }

export function resolveTransition(
  status: SiteVisitStatus,
  action: VisitAction,
  actor: VisitActor,
  scheduledAt: Date,
  now: Date = new Date(),
): TransitionResult {
  const deny = (error: string): TransitionResult => ({ ok: false, error })

  switch (action) {
    case "approve":
      if (actor !== "admin") return deny("Only an admin can approve a visit request.")
      if (status !== "pending_review") return deny("Only a request awaiting review can be approved.")
      return { ok: true, next: "requested", needsSlot: false }
    case "reject":
      if (actor !== "admin") return deny("Only an admin can decline a visit request.")
      if (status !== "pending_review") return deny("Only a request awaiting review can be declined.")
      return { ok: true, next: "rejected", needsSlot: false }
    case "confirm":
      if (actor !== "associate") return deny("Only the associate can confirm a visit request.")
      if (status !== "requested") return deny("Only a new request can be confirmed.")
      return { ok: true, next: "confirmed", needsSlot: false }
    case "propose":
      if (actor !== "associate") return deny("Only the associate can propose another slot.")
      if (status === "pending_review") return deny("This request is still awaiting admin review.")
      if (!ACTIVE_VISIT_STATUSES.includes(status)) return deny("This visit can no longer be rescheduled.")
      return { ok: true, next: "rescheduled", needsSlot: true }
    case "accept":
      if (actor !== "buyer") return deny("Only the buyer can accept a proposed slot.")
      if (status !== "rescheduled") return deny("There is no proposed slot to accept.")
      return { ok: true, next: "confirmed", needsSlot: false }
    case "cancel":
      if (!ACTIVE_VISIT_STATUSES.includes(status)) return deny("This visit is already closed.")
      if (actor === "associate" && status === "pending_review") return deny("This request is still awaiting admin review.")
      return { ok: true, next: "cancelled", needsSlot: false }
    case "complete":
      if (actor !== "associate") return deny("Only the associate can mark a visit completed.")
      if (status !== "confirmed") return deny("Only a confirmed visit can be completed.")
      if (scheduledAt.getTime() > now.getTime()) return deny("A visit can only be completed once its time has passed.")
      return { ok: true, next: "completed", needsSlot: false }
    default:
      return deny("Unknown action.")
  }
}

export function isVisitAction(value: unknown): value is VisitAction {
  return (
    value === "approve" ||
    value === "reject" ||
    value === "confirm" ||
    value === "propose" ||
    value === "accept" ||
    value === "cancel" ||
    value === "complete"
  )
}

// The buyer/associate endpoint only serves these. Approve and reject go through the admin endpoint.
export function isParticipantAction(value: unknown): value is Exclude<VisitAction, "approve" | "reject"> {
  return isVisitAction(value) && value !== "approve" && value !== "reject"
}

export function sanitizeRejectionReason(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined
  // eslint-disable-next-line no-control-regex
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, MAX_REJECTION_REASON_LENGTH)
  return cleaned || undefined
}

export function isDuplicateKeyError(error: unknown): boolean {
  return typeof error === "object" && error !== null && (error as { code?: number }).code === 11000
}

let indexesPromise: Promise<void> | null = null

export async function ensureSiteVisitIndexes(db: Db) {
  if (!indexesPromise) {
    const collection = db.collection(SITE_VISITS_COLLECTION)
    indexesPromise = Promise.all([
      // Prevents two active visits for the same property at the same instant.
      collection.createIndex(
        { property_id: 1, scheduled_at: 1 },
        { unique: true, partialFilterExpression: { active: true }, name: "one_active_visit_per_slot" },
      ),
      collection.createIndex({ buyer_id: 1, created_at: -1 }, { name: "buyer_visits" }),
      collection.createIndex({ associate_id: 1, scheduled_at: 1 }, { name: "associate_visits" }),
    ])
      .then(() => undefined)
      .catch((error) => {
        indexesPromise = null
        throw error
      })
  }
  await indexesPromise
}

export function getSiteVisitCollection(db: Db) {
  return db.collection<SiteVisit>(SITE_VISITS_COLLECTION)
}

export async function listAvailableSlots(db: Db, propertyId: string, date: string, now: Date = new Date()) {
  const dayStart = slotToUtc(date, SITE_VISIT_SLOTS[0])
  const dayEnd = slotToUtc(date, SITE_VISIT_SLOTS[SITE_VISIT_SLOTS.length - 1])
  if (!dayStart || !dayEnd) return null

  const booked = await getSiteVisitCollection(db)
    .find({ property_id: propertyId, active: true, scheduled_at: { $gte: dayStart, $lte: dayEnd } }, { projection: { scheduled_at: 1 } })
    .toArray()
  const bookedTimes = new Set(booked.map((visit) => visit.scheduled_at.getTime()))

  return SITE_VISIT_SLOTS.map((slot) => {
    const result = validateVisitSlot(date, slot, now)
    const taken = bookedTimes.has(slotToUtc(date, slot)!.getTime())
    return { slot, available: result.ok && !taken }
  })
}

export interface VisitableListing {
  id: string
  name: string
  slug?: string
  associateId: string | null
}

// Only approved, still-available listings can be visited. Legacy listings with no review_status count as approved.
export async function findVisitableListing(db: Db, propertyId: string): Promise<VisitableListing | null> {
  if (!ObjectId.isValid(propertyId)) return null
  const listing = await db.collection("listings").findOne({
    _id: new ObjectId(propertyId),
    $and: [
      { $or: [{ review_status: "approved" }, { review_status: { $exists: false } }, { review_status: null }] },
      { $or: [{ status: "active" }, { status: "available" }, { status: { $exists: false } }] },
    ],
  })
  if (!listing) return null
  return {
    id: listing._id.toString(),
    name: typeof listing.property_name === "string" ? listing.property_name : "Property",
    slug: typeof listing.slug === "string" ? listing.slug : undefined,
    associateId: typeof listing.seller === "string" && listing.seller ? listing.seller : null,
  }
}

export interface CreateVisitInput {
  propertyId: string
  propertyName: string
  propertySlug?: string
  associateId: string | null
  buyerId: string
  buyerName: string
  buyerPhone?: string
  note?: string
  scheduledAt: Date
}

export type CreateVisitResult =
  | { ok: true; visit: SiteVisit }
  | { ok: false; code: "slot_taken" | "already_requested"; error: string }

export async function createSiteVisit(db: Db, input: CreateVisitInput): Promise<CreateVisitResult> {
  await ensureSiteVisitIndexes(db)
  const collection = getSiteVisitCollection(db)

  const existing = await collection.findOne({ property_id: input.propertyId, buyer_id: input.buyerId, active: true })
  if (existing) {
    return { ok: false, code: "already_requested", error: "You already have an open visit request for this property." }
  }

  const now = new Date()
  const visit: SiteVisit = {
    _id: new ObjectId(),
    property_id: input.propertyId,
    property_name: input.propertyName,
    property_slug: input.propertySlug,
    buyer_id: input.buyerId,
    buyer_name: input.buyerName,
    buyer_phone: input.buyerPhone,
    associate_id: input.associateId,
    note: input.note,
    scheduled_at: input.scheduledAt,
    status: "pending_review",
    active: true,
    history: [{ status: "pending_review", at: now, actor: "buyer", scheduled_at: input.scheduledAt }],
    created_at: now,
    updated_at: now,
  }

  try {
    await collection.insertOne(visit)
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      return { ok: false, code: "slot_taken", error: "That slot was just taken. Please choose another." }
    }
    throw error
  }

  await notifyVisitParties(db, visit, "submitted")
  return { ok: true, visit }
}

export type ApplyActionResult =
  | { ok: true; visit: SiteVisit }
  | { ok: false; code: "invalid" | "slot_taken" | "conflict"; error: string }

export async function applyVisitAction(
  db: Db,
  visit: SiteVisit,
  action: VisitAction,
  actor: VisitActor,
  slot?: { scheduledAt: Date },
  now: Date = new Date(),
  review?: { adminId: string; reason?: string },
): Promise<ApplyActionResult> {
  const transition = resolveTransition(visit.status, action, actor, visit.scheduled_at, now)
  if (!transition.ok) return { ok: false, code: "invalid", error: transition.error }
  if (transition.needsSlot && !slot) return { ok: false, code: "invalid", error: "Choose a new date and time slot." }

  const scheduledAt = transition.needsSlot && slot ? slot.scheduledAt : visit.scheduled_at
  const active = ACTIVE_VISIT_STATUSES.includes(transition.next)

  try {
    // Matching the previous status makes concurrent updates safe: only one wins.
    const updated = await getSiteVisitCollection(db).findOneAndUpdate(
      { _id: visit._id, status: visit.status },
      {
        $set: {
          status: transition.next,
          active,
          scheduled_at: scheduledAt,
          updated_at: now,
          ...(action === "propose" ? { proposed_by: actor } : {}),
          ...(action === "approve" || action === "reject"
            ? {
                reviewed_by: review?.adminId,
                reviewed_at: now,
                ...(action === "reject" && review?.reason ? { rejection_reason: review.reason } : {}),
              }
            : {}),
        },
        $push: { history: { status: transition.next, at: now, actor, scheduled_at: scheduledAt } },
      },
      { returnDocument: "after" },
    )
    if (!updated) return { ok: false, code: "conflict", error: "This visit was just updated. Refresh and try again." }

    await notifyVisitParties(db, updated, action, actor)
    return { ok: true, visit: updated }
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      return { ok: false, code: "slot_taken", error: "That slot is already booked. Choose another." }
    }
    throw error
  }
}

type VisitCopy = { title: string; description: string }

const EVENT_COPY: Record<Exclude<VisitAction, "approve" | "reject"> | "submitted", (visit: SiteVisit) => VisitCopy> = {
  submitted: (v) => ({
    title: "Site visit request awaiting review",
    description: `${v.buyer_name} asked to visit ${v.property_name} on ${formatVisitDate(v.scheduled_at)}.`,
  }),
  confirm: (v) => ({
    title: "Site visit confirmed",
    description: `Your visit to ${v.property_name} is confirmed for ${formatVisitDate(v.scheduled_at)}.`,
  }),
  propose: (v) => ({
    title: "New visit time proposed",
    description: `A new time was proposed for ${v.property_name}: ${formatVisitDate(v.scheduled_at)}. Please confirm it.`,
  }),
  accept: (v) => ({
    title: "Proposed visit time accepted",
    description: `${v.buyer_name} accepted ${formatVisitDate(v.scheduled_at)} for ${v.property_name}.`,
  }),
  cancel: (v) => ({
    title: "Site visit cancelled",
    description: `The visit to ${v.property_name} on ${formatVisitDate(v.scheduled_at)} was cancelled.`,
  }),
  complete: (v) => ({
    title: "Site visit completed",
    description: `The visit to ${v.property_name} was marked completed.`,
  }),
}

async function notifyVisitParties(
  db: Db,
  visit: SiteVisit,
  event: VisitAction | "submitted",
  actor: VisitActor = "buyer",
) {
  const type: NotificationType = "site_visit_update"
  const eventId = `${visit._id.toString()}:${event}:${visit.scheduled_at.getTime()}`
  const when = formatVisitDate(visit.scheduled_at)

  try {
    const toBuyer = (copy: VisitCopy) =>
      createUserNotification(db, visit.buyer_id, { eventId, type, ...copy, href: "/buyer/site-visits" })
    const toAdmins = (copy: VisitCopy) =>
      notifyRoleUsers(db, "admin", { eventId, type, ...copy, href: "/admin/site-visits" })
    const toAssociate = async (copy: VisitCopy) => {
      if (visit.associate_id) {
        await createUserNotification(db, visit.associate_id, { eventId, type, ...copy, href: "/associate/site-visits" })
      } else {
        await toAdmins(copy)
      }
    }

    if (event === "submitted") {
      await Promise.all([
        toAdmins(EVENT_COPY.submitted(visit)),
        toBuyer({
          title: "Site visit request received",
          description: `Your request to visit ${visit.property_name} on ${when} is being reviewed. We will update you shortly.`,
        }),
      ])
    } else if (event === "approve") {
      await Promise.all([
        visit.associate_id
          ? toAssociate({
              title: "New site visit request",
              description: `${visit.buyer_name} asked to visit ${visit.property_name} on ${when}.`,
            })
          : Promise.resolve(),
        toBuyer({
          title: "Site visit request approved",
          description: `Your request to visit ${visit.property_name} on ${when} was approved and sent to the associate for confirmation.`,
        }),
      ])
    } else if (event === "reject") {
      const reason = visit.rejection_reason ? ` Reason: ${visit.rejection_reason}` : ""
      await toBuyer({
        title: "Site visit request declined",
        description: `Your request to visit ${visit.property_name} on ${when} could not be accepted.${reason}`,
      })
    } else {
      const copy = EVENT_COPY[event](visit)
      const cancelledBeforeApproval = visit.history.at(-2)?.status === "pending_review"
      if (actor === "associate") {
        await toBuyer(copy)
      } else if (cancelledBeforeApproval) {
        await toAdmins(copy)
      } else {
        await toAssociate(copy)
      }
    }
  } catch (error) {
    // Notification failure must never undo a booking change.
    console.error("[Site Visits] notification failed:", error)
  }
}
