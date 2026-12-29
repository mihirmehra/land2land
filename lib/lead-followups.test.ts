import { describe, expect, it } from "vitest"
import {
  buildFollowUpFilter,
  clampInt,
  endOfTodayIST,
  escapeRegex,
  getFollowUpBucket,
  parseLeadUpdate,
} from "./lead-followups"

// 2026-12-29 10:00 IST
const NOW = new Date("2026-12-29T04:30:00.000Z")

describe("endOfTodayIST", () => {
  it("ends at midnight India time", () => {
    expect(endOfTodayIST(NOW).toISOString()).toBe("2026-12-29T18:30:00.000Z")
  })

  it("rolls to the next IST day after 18:30 UTC", () => {
    expect(endOfTodayIST(new Date("2026-12-29T19:00:00.000Z")).toISOString()).toBe("2026-12-30T18:30:00.000Z")
  })
})

describe("getFollowUpBucket", () => {
  it("classifies overdue, today and upcoming", () => {
    expect(getFollowUpBucket("2026-12-29T03:00:00.000Z", "new", NOW)).toBe("overdue")
    expect(getFollowUpBucket("2026-12-29T12:00:00.000Z", "contacted", NOW)).toBe("today")
    expect(getFollowUpBucket("2026-12-30T12:00:00.000Z", "qualified", NOW)).toBe("upcoming")
  })

  it("ignores missing dates and closed leads", () => {
    expect(getFollowUpBucket(null, "new", NOW)).toBeNull()
    expect(getFollowUpBucket("2026-12-20T00:00:00.000Z", "lost", NOW)).toBeNull()
    expect(getFollowUpBucket("2026-12-20T00:00:00.000Z", "converted", NOW)).toBeNull()
    expect(getFollowUpBucket("not a date", "new", NOW)).toBeNull()
  })
})

describe("buildFollowUpFilter", () => {
  it("restricts every bucket to open leads", () => {
    for (const bucket of ["overdue", "today", "upcoming"] as const) {
      expect(buildFollowUpFilter(bucket, NOW).status).toEqual({ $in: ["new", "contacted", "qualified"] })
    }
  })

  it("keeps buckets disjoint", () => {
    expect(buildFollowUpFilter("overdue", NOW).next_follow_up).toEqual({ $lt: NOW })
    expect(buildFollowUpFilter("today", NOW).next_follow_up).toEqual({ $gte: NOW, $lte: endOfTodayIST(NOW) })
    expect(buildFollowUpFilter("upcoming", NOW).next_follow_up).toEqual({ $gt: endOfTodayIST(NOW) })
  })
})

describe("parseLeadUpdate", () => {
  it("accepts a valid follow-up date and note", () => {
    const result = parseLeadUpdate({ next_follow_up: "2026-12-31T10:00:00.000Z", follow_up_note: "  Call after site visit " }, NOW)
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.set.next_follow_up).toEqual(new Date("2026-12-31T10:00:00.000Z"))
      expect(result.note).toBe("Call after site visit")
    }
  })

  it("rejects past, far-future and malformed dates", () => {
    expect(parseLeadUpdate({ next_follow_up: "2026-12-01T00:00:00.000Z" }, NOW).ok).toBe(false)
    expect(parseLeadUpdate({ next_follow_up: "2031-01-01T00:00:00.000Z" }, NOW).ok).toBe(false)
    expect(parseLeadUpdate({ next_follow_up: "garbage" }, NOW).ok).toBe(false)
    expect(parseLeadUpdate({ next_follow_up: 12345 }, NOW).ok).toBe(false)
  })

  it("allows clearing the follow-up", () => {
    const result = parseLeadUpdate({ next_follow_up: null }, NOW)
    expect(result.ok && result.set.next_follow_up).toBeNull()
  })

  it("rejects unknown status, priority and outcome values", () => {
    expect(parseLeadUpdate({ status: "won" }, NOW).ok).toBe(false)
    expect(parseLeadUpdate({ priority: "critical" }, NOW).ok).toBe(false)
    expect(parseLeadUpdate({ contact_outcome: "answered" }, NOW).ok).toBe(false)
  })

  it("does not advance last contacted for no answer, but does for a real outcome", () => {
    const noAnswer = parseLeadUpdate({ contact_outcome: "no_answer" }, NOW)
    expect(noAnswer.ok && noAnswer.set.last_contacted_at).toBeUndefined()
    expect(noAnswer.ok && noAnswer.set.contact_outcome).toBe("no_answer")

    const interested = parseLeadUpdate({ contact_outcome: "interested" }, NOW)
    expect(interested.ok && interested.set.last_contacted_at).toEqual(NOW)
  })

  it("ignores fields outside the allowlist", () => {
    const result = parseLeadUpdate({ status: "contacted", assigned_to: "someone-else", property_owner_id: "x" }, NOW)
    expect(result.ok && Object.keys(result.set).sort()).toEqual(["status"])
  })

  it("rejects empty, oversized and non-object bodies", () => {
    expect(parseLeadUpdate({}, NOW).ok).toBe(false)
    expect(parseLeadUpdate(null, NOW).ok).toBe(false)
    expect(parseLeadUpdate([], NOW).ok).toBe(false)
    expect(parseLeadUpdate({ follow_up_note: "x".repeat(1001) }, NOW).ok).toBe(false)
  })
})

describe("query helpers", () => {
  it("escapes regex metacharacters", () => {
    expect(escapeRegex("a.b(c)+")).toBe("a\\.b\\(c\\)\\+")
  })

  it("clamps pagination", () => {
    expect(clampInt("-4", 1, 1, 100)).toBe(1)
    expect(clampInt("9999", 20, 1, 50)).toBe(50)
    expect(clampInt("abc", 20, 1, 50)).toBe(20)
    expect(clampInt(null, 20, 1, 50)).toBe(20)
  })
})
