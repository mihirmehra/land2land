import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { buildOneSignalBody, getPushCopy, sendPushNotification } from "./push"

const USER_ID = "64b7f0f2a1b2c3d4e5f60718"

function fakeDb(preferences?: { push?: boolean }) {
  return {
    collection: () => ({
      findOne: vi.fn().mockResolvedValue({ notification_preferences: preferences }),
    }),
  } as never
}

function jsonResponse(body: unknown, status = 200) {
  return { ok: status < 400, status, json: async () => body } as Response
}

describe("buildOneSignalBody", () => {
  it("targets the external id and uses generic copy", () => {
    const body = buildOneSignalBody(USER_ID, { type: "enquiry_received", href: "/associate/leads" }, "app-1", "https://example.com")
    expect(body.include_aliases).toEqual({ external_id: [USER_ID] })
    expect(body.url).toBe("https://example.com/associate/leads")
    expect(JSON.stringify(body)).not.toMatch(/phone|email/i)
  })

  it("replaces unsafe hrefs with the home page", () => {
    const body = buildOneSignalBody(USER_ID, { type: "x", href: "//evil.com" }, "app-1", "https://example.com")
    expect(body.url).toBe("https://example.com/")
  })

  it("falls back to generic copy for unknown types", () => {
    expect(getPushCopy("nope").title).toBe("Land2Land")
  })
})

describe("sendPushNotification", () => {
  beforeEach(() => {
    process.env.ONESIGNAL_REST_API_KEY = "test-key"
    vi.spyOn(console, "log").mockImplementation(() => {})
  })
  afterEach(() => {
    delete process.env.ONESIGNAL_REST_API_KEY
    vi.restoreAllMocks()
  })

  it("skips when the API key is not configured", async () => {
    delete process.env.ONESIGNAL_REST_API_KEY
    const fetchImpl = vi.fn()
    const result = await sendPushNotification(fakeDb(), USER_ID, { type: "x", href: "/" }, fetchImpl as never)
    expect(result).toEqual({ status: "skipped", reason: "not_configured" })
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it("respects the user's push preference", async () => {
    const fetchImpl = vi.fn()
    const result = await sendPushNotification(fakeDb({ push: false }), USER_ID, { type: "x", href: "/" }, fetchImpl as never)
    expect(result).toEqual({ status: "skipped", reason: "preference_off" })
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it("reports a send with the recipient count", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ id: "n1", recipients: 2 }))
    const result = await sendPushNotification(fakeDb(), USER_ID, { type: "x", href: "/" }, fetchImpl as never)
    expect(result).toEqual({ status: "sent", recipients: 2 })
    expect(fetchImpl.mock.calls[0][1].headers.Authorization).toBe("Key test-key")
  })

  it("treats a user with no subscribed device as skipped", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(jsonResponse({ errors: ["All included players are not subscribed"] }))
    const result = await sendPushNotification(fakeDb(), USER_ID, { type: "x", href: "/" }, fetchImpl as never)
    expect(result).toEqual({ status: "skipped", reason: "no_subscription" })
  })

  it("never throws when the network fails", async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error("boom"))
    const result = await sendPushNotification(fakeDb(), USER_ID, { type: "x", href: "/" }, fetchImpl as never)
    expect(result.status).toBe("failed")
  })
})
