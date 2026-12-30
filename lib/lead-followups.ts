export const LEAD_STATUSES = ["new", "contacted", "qualified", "converted", "lost"] as const
export const LEAD_PRIORITIES = ["low", "medium", "high", "urgent"] as const
export const CONTACT_OUTCOMES = ["no_answer", "interested", "visit_scheduled", "not_interested", "call_later"] as const

export type LeadStatusValue = (typeof LEAD_STATUSES)[number]
export type LeadPriorityValue = (typeof LEAD_PRIORITIES)[number]
export type ContactOutcome = (typeof CONTACT_OUTCOMES)[number]
export type FollowUpBucket = "overdue" | "today" | "upcoming"

export const CLOSED_LEAD_STATUSES: readonly LeadStatusValue[] = ["converted", "lost"]
export const OPEN_LEAD_STATUSES: readonly LeadStatusValue[] = ["new", "contacted", "qualified"]

export const MAX_NOTE_LENGTH = 1000
const MAX_FOLLOW_UP_AHEAD_MS = 2 * 365 * 24 * 60 * 60 * 1000
const PAST_TOLERANCE_MS = 60 * 60 * 1000
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

export const CONTACT_OUTCOME_LABELS: Record<ContactOutcome, string> = {
  no_answer: "No answer",
  interested: "Interested",
  visit_scheduled: "Visit scheduled",
  not_interested: "Not interested",
  call_later: "Call again later",
}

/** End of the current calendar day in India Standard Time, which is what "today" means for these users. */
export function endOfTodayIST(now: Date): Date {
  const shifted = now.getTime() + IST_OFFSET_MS
  const startOfShiftedDay = Math.floor(shifted / DAY_MS) * DAY_MS
  return new Date(startOfShiftedDay + DAY_MS - IST_OFFSET_MS)
}

/** Closed leads never count as needing a follow-up. */
export function getFollowUpBucket(
  nextFollowUp: Date | string | null | undefined,
  status: string | undefined,
  now: Date = new Date(),
): FollowUpBucket | null {
  if (!nextFollowUp) return null
  if (status && (CLOSED_LEAD_STATUSES as readonly string[]).includes(status)) return null
  const due = new Date(nextFollowUp)
  if (Number.isNaN(due.getTime())) return null
  if (due.getTime() < now.getTime()) return "overdue"
  if (due.getTime() <= endOfTodayIST(now).getTime()) return "today"
  return "upcoming"
}

export function buildFollowUpFilter(bucket: FollowUpBucket, now: Date = new Date()): Record<string, unknown> {
  const endOfToday = endOfTodayIST(now)
  const open = { status: { $in: [...OPEN_LEAD_STATUSES] } }
  if (bucket === "overdue") return { ...open, next_follow_up: { $lt: now } }
  if (bucket === "today") return { ...open, next_follow_up: { $gte: now, $lte: endOfToday } }
  return { ...open, next_follow_up: { $gt: endOfToday } }
}

export function isFollowUpBucket(value: unknown): value is FollowUpBucket {
  return value === "overdue" || value === "today" || value === "upcoming"
}

export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

export function clampInt(raw: string | null, fallback: number, min: number, max: number): number {
  const parsed = Number.parseInt(raw ?? "", 10)
  if (!Number.isFinite(parsed)) return fallback
  return Math.min(max, Math.max(min, parsed))
}

export interface LeadUpdateResult {
  ok: true
  /** Fields for `$set`. */
  set: Record<string, unknown>
  /** Optional note text for the notes array. */
  note?: string
}

export type LeadUpdateParse = LeadUpdateResult | { ok: false; error: string }

/**
 * Validates an associate lead update against an explicit allowlist. Nothing outside these fields can be written,
 * and a contact outcome is only recorded when the associate chose it; a call is never assumed to have succeeded.
 */
export function parseLeadUpdate(body: unknown, now: Date = new Date()): LeadUpdateParse {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { ok: false, error: "Invalid request body" }
  const input = body as Record<string, unknown>
  const set: Record<string, unknown> = {}
  let note: string | undefined

  if (input.status !== undefined) {
    if (typeof input.status !== "string" || !(LEAD_STATUSES as readonly string[]).includes(input.status)) {
      return { ok: false, error: "Invalid status" }
    }
    set.status = input.status
  }

  if (input.priority !== undefined) {
    if (typeof input.priority !== "string" || !(LEAD_PRIORITIES as readonly string[]).includes(input.priority)) {
      return { ok: false, error: "Invalid priority" }
    }
    set.priority = input.priority
  }

  if (input.next_follow_up !== undefined) {
    if (input.next_follow_up === null || input.next_follow_up === "") {
      set.next_follow_up = null
    } else {
      if (typeof input.next_follow_up !== "string") return { ok: false, error: "Invalid follow-up date" }
      const date = new Date(input.next_follow_up)
      if (Number.isNaN(date.getTime())) return { ok: false, error: "Invalid follow-up date" }
      if (date.getTime() < now.getTime() - PAST_TOLERANCE_MS) {
        return { ok: false, error: "Follow-up date cannot be in the past" }
      }
      if (date.getTime() > now.getTime() + MAX_FOLLOW_UP_AHEAD_MS) {
        return { ok: false, error: "Follow-up date is too far ahead" }
      }
      set.next_follow_up = date
    }
  }

  if (input.last_contacted_at !== undefined) {
    if (input.last_contacted_at === null) {
      set.last_contacted_at = null
    } else {
      if (typeof input.last_contacted_at !== "string") return { ok: false, error: "Invalid last contacted date" }
      const date = new Date(input.last_contacted_at)
      if (Number.isNaN(date.getTime()) || date.getTime() > now.getTime() + PAST_TOLERANCE_MS) {
        return { ok: false, error: "Invalid last contacted date" }
      }
      set.last_contacted_at = date
    }
  }

  if (input.contact_outcome !== undefined && input.contact_outcome !== null) {
    if (typeof input.contact_outcome !== "string" || !(CONTACT_OUTCOMES as readonly string[]).includes(input.contact_outcome)) {
      return { ok: false, error: "Invalid contact outcome" }
    }
    set.contact_outcome = input.contact_outcome
    set.contact_outcome_at = now
    // "No answer" is an attempt, not a conversation, so it does not move the last-contacted date.
    if (input.contact_outcome !== "no_answer" && set.last_contacted_at === undefined) {
      set.last_contacted_at = now
    }
  }

  if (input.follow_up_note !== undefined && input.follow_up_note !== null && input.follow_up_note !== "") {
    if (typeof input.follow_up_note !== "string") return { ok: false, error: "Invalid note" }
    const trimmed = input.follow_up_note.trim()
    if (trimmed.length > MAX_NOTE_LENGTH) return { ok: false, error: `Note must be ${MAX_NOTE_LENGTH} characters or fewer` }
    if (trimmed) note = trimmed
  }

  if (Object.keys(set).length === 0 && !note) return { ok: false, error: "No valid fields to update" }
  return { ok: true, set, note }
}
