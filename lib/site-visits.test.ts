import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/notifications", () => ({
  createUserNotification: vi.fn(),
  notifyRoleUsers: vi.fn(),
}))

import {
  isParticipantAction,
  resolveTransition,
  sanitizeRejectionReason,
  sanitizeVisitNote,
  sanitizeVisitPhone,
  slotToUtc,
  validateVisitSlot,
} from "./site-visits"

const NOW = new Date("2026-12-29T06:00:00.000Z")

describe("slotToUtc", () => {
  it("converts an IST slot to UTC", () => {
    expect(slotToUtc("2027-01-05", "10:00")?.toISOString()).toBe("2027-01-05T04:30:00.000Z")
  })

  it("rolls into the previous UTC day for early IST slots", () => {
    expect(slotToUtc("2027-01-05", "10:00")?.getUTCDate()).toBe(5)
  })

  it("rejects bad dates and unknown slots", () => {
    expect(slotToUtc("2027-02-30", "10:00")).toBeNull()
    expect(slotToUtc("05-01-2027", "10:00")).toBeNull()
    expect(slotToUtc("2027-01-05", "09:15")).toBeNull()
  })
})

describe("validateVisitSlot", () => {
  it("accepts a slot inside the booking window", () => {
    expect(validateVisitSlot("2027-01-05", "11:00", NOW).ok).toBe(true)
  })

  it("rejects slots too soon, in the past, or too far ahead", () => {
    expect(validateVisitSlot("2026-12-29", "11:00", NOW).ok).toBe(false)
    expect(validateVisitSlot("2026-12-01", "11:00", NOW).ok).toBe(false)
    expect(validateVisitSlot("2027-03-01", "11:00", NOW).ok).toBe(false)
  })

  it("rejects non-string input", () => {
    expect(validateVisitSlot(undefined, 10, NOW).ok).toBe(false)
  })
})

describe("resolveTransition", () => {
  const future = new Date("2027-01-05T05:30:00.000Z")
  const past = new Date("2026-12-20T05:30:00.000Z")

  it("lets only the associate confirm a new request", () => {
    expect(resolveTransition("requested", "confirm", "associate", future, NOW)).toMatchObject({ ok: true, next: "confirmed" })
    expect(resolveTransition("requested", "confirm", "buyer", future, NOW).ok).toBe(false)
    expect(resolveTransition("confirmed", "confirm", "associate", future, NOW).ok).toBe(false)
  })

  it("requires a new slot when proposing", () => {
    expect(resolveTransition("requested", "propose", "associate", future, NOW)).toMatchObject({
      ok: true,
      next: "rescheduled",
      needsSlot: true,
    })
    expect(resolveTransition("cancelled", "propose", "associate", future, NOW).ok).toBe(false)
  })

  it("lets only the buyer accept a proposed slot", () => {
    expect(resolveTransition("rescheduled", "accept", "buyer", future, NOW)).toMatchObject({ ok: true, next: "confirmed" })
    expect(resolveTransition("rescheduled", "accept", "associate", future, NOW).ok).toBe(false)
    expect(resolveTransition("requested", "accept", "buyer", future, NOW).ok).toBe(false)
  })

  it("lets either party cancel an open visit but not a closed one", () => {
    expect(resolveTransition("confirmed", "cancel", "buyer", future, NOW).ok).toBe(true)
    expect(resolveTransition("requested", "cancel", "associate", future, NOW).ok).toBe(true)
    expect(resolveTransition("completed", "cancel", "buyer", future, NOW).ok).toBe(false)
  })

  it("lets only an admin approve a request that is awaiting review", () => {
    expect(resolveTransition("pending_review", "approve", "admin", future, NOW)).toMatchObject({ ok: true, next: "requested" })
    expect(resolveTransition("pending_review", "approve", "associate", future, NOW).ok).toBe(false)
    expect(resolveTransition("pending_review", "approve", "buyer", future, NOW).ok).toBe(false)
    expect(resolveTransition("requested", "approve", "admin", future, NOW).ok).toBe(false)
  })

  it("lets only an admin decline a request that is awaiting review", () => {
    expect(resolveTransition("pending_review", "reject", "admin", future, NOW)).toMatchObject({ ok: true, next: "rejected" })
    expect(resolveTransition("pending_review", "reject", "associate", future, NOW).ok).toBe(false)
    expect(resolveTransition("confirmed", "reject", "admin", future, NOW).ok).toBe(false)
  })

  it("keeps the associate out of a request until it is approved", () => {
    expect(resolveTransition("pending_review", "confirm", "associate", future, NOW).ok).toBe(false)
    expect(resolveTransition("pending_review", "propose", "associate", future, NOW).ok).toBe(false)
    expect(resolveTransition("pending_review", "cancel", "associate", future, NOW).ok).toBe(false)
  })

  it("lets the buyer cancel while a request is still under review", () => {
    expect(resolveTransition("pending_review", "cancel", "buyer", future, NOW)).toMatchObject({ ok: true, next: "cancelled" })
  })

  it("treats a declined request as closed", () => {
    expect(resolveTransition("rejected", "cancel", "buyer", future, NOW).ok).toBe(false)
    expect(resolveTransition("rejected", "approve", "admin", future, NOW).ok).toBe(false)
  })

  it("only completes confirmed visits whose time has passed", () => {
    expect(resolveTransition("confirmed", "complete", "associate", past, NOW)).toMatchObject({ ok: true, next: "completed" })
    expect(resolveTransition("confirmed", "complete", "associate", future, NOW).ok).toBe(false)
    expect(resolveTransition("requested", "complete", "associate", past, NOW).ok).toBe(false)
    expect(resolveTransition("confirmed", "complete", "buyer", past, NOW).ok).toBe(false)
  })
})

describe("sanitizers", () => {
  it("trims and limits notes and strips control characters", () => {
    expect(sanitizeVisitNote("  hello\u0000 world ")).toBe("hello  world")
    expect(sanitizeVisitNote("x".repeat(900))?.length).toBe(500)
    expect(sanitizeVisitNote("   ")).toBeUndefined()
    expect(sanitizeVisitNote(42)).toBeUndefined()
  })

  it("accepts plausible phone numbers only", () => {
    expect(sanitizeVisitPhone("+91 98765 43210")).toBe("+919876543210")
    expect(sanitizeVisitPhone("12345")).toBeUndefined()
    expect(sanitizeVisitPhone("call me")).toBeUndefined()
  })
})

describe("admin review guards", () => {
  it("keeps approve and reject off the buyer and associate endpoint", () => {
    expect(isParticipantAction("approve")).toBe(false)
    expect(isParticipantAction("reject")).toBe(false)
    expect(isParticipantAction("confirm")).toBe(true)
    expect(isParticipantAction("cancel")).toBe(true)
    expect(isParticipantAction("nope")).toBe(false)
  })

  it("cleans and limits the rejection reason", () => {
    expect(sanitizeRejectionReason("  Not available\u0000 that day ")).toBe("Not available  that day")
    expect(sanitizeRejectionReason("x".repeat(900))?.length).toBe(300)
    expect(sanitizeRejectionReason("   ")).toBeUndefined()
    expect(sanitizeRejectionReason(42)).toBeUndefined()
  })
})
