import { describe, expect, it } from "vitest"
import { isAuthorizedCronRequest } from "./cron-auth"

describe("isAuthorizedCronRequest", () => {
  it("accepts the exact bearer secret", () => {
    expect(isAuthorizedCronRequest("Bearer s3cret", "s3cret")).toBe(true)
  })
  it("rejects a wrong secret or missing header", () => {
    expect(isAuthorizedCronRequest("Bearer nope", "s3cret")).toBe(false)
    expect(isAuthorizedCronRequest(null, "s3cret")).toBe(false)
  })
  it("fails closed when no secret is configured", () => {
    expect(isAuthorizedCronRequest("Bearer ", "")).toBe(false)
    expect(isAuthorizedCronRequest("Bearer undefined", undefined)).toBe(false)
  })
})
