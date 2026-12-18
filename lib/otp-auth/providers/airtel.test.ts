import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { airtelProvider, createAirtelProvider, renderAirtelOtpMessage } from "./airtel"
import type { AirtelApiSpec } from "./airtel-spec"
import { OtpProviderError } from "./types"

/**
 * The real Airtel IQ wire contract is not confirmed (see airtel-spec.ts), so these
 * tests exercise the transport layer, error classification, configuration and
 * log hygiene against a fictional contract and mocked HTTP responses. They do not
 * prove that live Airtel IQ delivery works.
 */
const testSpec: AirtelApiSpec = {
  confirmed: true,
  buildSendRequest: ({ config, recipientE164, message }) => ({
    url: `${config.endpoint}/sms`,
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Basic ${Buffer.from(`${config.username}:${config.password}`).toString("base64")}`,
    },
    body: JSON.stringify({
      to: recipientE164,
      text: message,
      entity: config.entityId,
      sender: config.senderId,
      template: config.templateId,
    }),
  }),
  interpretSendResponse: ({ json }) => {
    const body = json as { status?: string; code?: string; messageId?: string } | null
    if (!body || typeof body !== "object") return { result: "unknown" }
    if (body.status === "SUCCESS") return { result: "accepted", providerRef: body.messageId, providerCode: body.code }
    if (body.status === "FAILED") {
      const categories: Record<string, "validation" | "dlt" | "authentication" | undefined> = {
        INVALID_RECIPIENT: "validation",
        INVALID_TEMPLATE: "dlt",
        INVALID_SENDER: "dlt",
        BAD_CREDENTIALS: "authentication",
      }
      return {
        result: "rejected",
        category: (body.code && categories[body.code]) || "provider_rejected",
        providerCode: body.code,
        message: body.code ?? "failed",
      }
    }
    return { result: "unknown", providerCode: body.code }
  },
}

const ENV = {
  AIRTEL_IQ_API_ENDPOINT: "https://api.airtel.test/v1",
  AIRTEL_IQ_USERNAME: "test-user-name",
  AIRTEL_IQ_PASSWORD: "super-secret-password",
  AIRTEL_DLT_ENTITY_ID: "1101234567890",
  AIRTEL_DLT_SENDER_ID: "LNDTWO",
  AIRTEL_DLT_TEMPLATE_ID: "1107000000000",
  AIRTEL_DLT_TEMPLATE_TEXT: "{#var#} is your Land2Land OTP. Do not share it.",
}

const PHONE = "+919876543210"
const CODE = "482913"

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } })
}

function sendWith(fetchImpl: typeof fetch) {
  return createAirtelProvider(testSpec, fetchImpl).send({ phoneE164: PHONE, code: CODE, correlationId: "corr-1" })
}

async function failure(fetchImpl: typeof fetch): Promise<OtpProviderError> {
  try {
    await sendWith(fetchImpl)
  } catch (error) {
    expect(error).toBeInstanceOf(OtpProviderError)
    return error as OtpProviderError
  }
  throw new Error("expected the send to fail")
}

beforeEach(() => {
  for (const [name, value] of Object.entries(ENV)) vi.stubEnv(name, value)
  vi.spyOn(console, "log").mockImplementation(() => {})
  vi.spyOn(console, "warn").mockImplementation(() => {})
  vi.spyOn(console, "error").mockImplementation(() => {})
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe("Airtel provider: success", () => {
  it("accepts a valid response and returns the provider reference", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ status: "SUCCESS", messageId: "msg-123", code: "200" }))
    const result = await sendWith(fetchImpl as unknown as typeof fetch)
    expect(result).toEqual({ providerRef: "msg-123", deliveryState: "PROVIDER_ACCEPTED" })
    expect(fetchImpl).toHaveBeenCalledTimes(1)
  })

  it("renders the DLT template with the OTP and sends it to the configured endpoint only", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ status: "SUCCESS", messageId: "m" }))
    await sendWith(fetchImpl as unknown as typeof fetch)
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe("https://api.airtel.test/v1/sms")
    expect(JSON.parse(String(init.body)).text).toBe(`${CODE} is your Land2Land OTP. Do not share it.`)
    expect(init.redirect).toBe("error")
  })
})

describe("Airtel provider: provider rejections", () => {
  const cases: Array<[string, string, string]> = [
    ["invalid recipient", "INVALID_RECIPIENT", "validation"],
    ["invalid DLT template", "INVALID_TEMPLATE", "dlt"],
    ["invalid sender", "INVALID_SENDER", "dlt"],
    ["invalid credentials in a 200 body", "BAD_CREDENTIALS", "authentication"],
    ["an unmapped rejection code", "SOMETHING_ELSE", "provider_rejected"],
  ]
  it.each(cases)("classifies %s", async (_label, code, category) => {
    const error = await failure(vi.fn(async () => jsonResponse({ status: "FAILED", code })) as unknown as typeof fetch)
    expect(error.category).toBe(category)
    expect(error.providerCode).toBe(code)
    expect(error.ambiguous).toBe(false)
  })
})

describe("Airtel provider: HTTP errors", () => {
  const cases: Array<[number, string, boolean]> = [
    [400, "provider_rejected", false],
    [401, "authentication", false],
    [403, "authorization", false],
    [429, "rate_limit", true],
    [500, "provider_unavailable", true],
    [502, "provider_unavailable", true],
    [503, "provider_unavailable", true],
  ]
  it.each(cases)("maps HTTP %i to %s (retryable: %s)", async (status, category, retryable) => {
    const error = await failure(vi.fn(async () => new Response("nope", { status })) as unknown as typeof fetch)
    expect(error.category).toBe(category)
    expect(error.retryable).toBe(retryable)
    expect(error.httpStatus).toBe(status)
    expect(error.ambiguous).toBe(false)
  })

  it("treats a gateway timeout status as ambiguous", async () => {
    const error = await failure(vi.fn(async () => new Response("", { status: 504 })) as unknown as typeof fetch)
    expect(error.category).toBe("timeout")
    expect(error.ambiguous).toBe(true)
  })

  it("lets the spec classify provider-specific failure bodies", async () => {
    const spec: AirtelApiSpec = {
      ...testSpec,
      classifyHttpFailure: ({ json }) =>
        (json as { code?: string } | null)?.code === "DLT_MISMATCH"
          ? { result: "rejected", category: "dlt", providerCode: "DLT_MISMATCH", message: "dlt" }
          : null,
    }
    const fetchImpl = vi.fn(async () => jsonResponse({ code: "DLT_MISMATCH" }, 400)) as unknown as typeof fetch
    await expect(createAirtelProvider(spec, fetchImpl).send({ phoneE164: PHONE, code: CODE })).rejects.toMatchObject({
      category: "dlt",
      providerCode: "DLT_MISMATCH",
    })
  })
})

describe("Airtel provider: transport failures", () => {
  it("reports a timeout as ambiguous (the SMS may still be sent)", async () => {
    const timeout = Object.assign(new Error("timed out"), { name: "TimeoutError" })
    const error = await failure(vi.fn(async () => Promise.reject(timeout)) as unknown as typeof fetch)
    expect(error.category).toBe("timeout")
    expect(error.ambiguous).toBe(true)
    expect(error.retryable).toBe(true)
  })

  it("reports a DNS failure as not sent", async () => {
    const dns = Object.assign(new TypeError("fetch failed"), { cause: { code: "ENOTFOUND" } })
    const error = await failure(vi.fn(async () => Promise.reject(dns)) as unknown as typeof fetch)
    expect(error.category).toBe("network")
    expect(error.ambiguous).toBe(false)
  })

  it("reports a connection reset after submission as ambiguous", async () => {
    const reset = Object.assign(new TypeError("fetch failed"), { cause: { code: "ECONNRESET" } })
    const error = await failure(vi.fn(async () => Promise.reject(reset)) as unknown as typeof fetch)
    expect(error.category).toBe("network")
    expect(error.ambiguous).toBe(true)
  })
})

describe("Airtel provider: unusable responses never count as success", () => {
  it("rejects malformed JSON", async () => {
    const error = await failure(vi.fn(async () => new Response("{not json", { status: 200 })) as unknown as typeof fetch)
    expect(error.category).toBe("malformed_response")
  })

  it("rejects an empty 200 response", async () => {
    const error = await failure(vi.fn(async () => new Response("", { status: 200 })) as unknown as typeof fetch)
    expect(error.category).toBe("malformed_response")
  })

  it("rejects an unknown response code", async () => {
    const error = await failure(
      vi.fn(async () => jsonResponse({ status: "PENDING_REVIEW", code: "ZZ9" })) as unknown as typeof fetch,
    )
    expect(error.category).toBe("malformed_response")
    expect(error.providerCode).toBe("ZZ9")
  })
})

describe("Airtel provider: configuration", () => {
  it("reports each missing environment variable by name only", () => {
    vi.stubEnv("AIRTEL_IQ_PASSWORD", "")
    vi.stubEnv("AIRTEL_DLT_TEMPLATE_ID", "")
    const provider = createAirtelProvider(testSpec)
    expect(() => provider.assertConfigured()).toThrowError(/AIRTEL_IQ_PASSWORD, AIRTEL_DLT_TEMPLATE_ID/)
    const diagnostics = provider.diagnostics?.()
    expect(diagnostics?.configured).toBe(false)
    expect(diagnostics?.missing).toEqual(["AIRTEL_IQ_PASSWORD", "AIRTEL_DLT_TEMPLATE_ID"])
    expect(JSON.stringify(diagnostics)).not.toContain(ENV.AIRTEL_IQ_PASSWORD)
  })

  it("does not call the network when configuration is missing", async () => {
    vi.stubEnv("AIRTEL_IQ_USERNAME", "")
    const fetchImpl = vi.fn()
    await expect(
      createAirtelProvider(testSpec, fetchImpl as unknown as typeof fetch).send({ phoneE164: PHONE, code: CODE }),
    ).rejects.toMatchObject({ category: "configuration", kind: "config" })
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it("refuses a non-https endpoint and one with embedded credentials", () => {
    vi.stubEnv("AIRTEL_IQ_API_ENDPOINT", "http://api.airtel.test/v1")
    expect(() => createAirtelProvider(testSpec).assertConfigured()).toThrowError(/https/)
    vi.stubEnv("AIRTEL_IQ_API_ENDPOINT", "https://user:pw@api.airtel.test/v1")
    expect(() => createAirtelProvider(testSpec).assertConfigured()).toThrowError(/credentials/)
  })

  it("requires exactly one {#var#} placeholder in the template", () => {
    expect(() => renderAirtelOtpMessage("123456", "No placeholder")).toThrowError(/placeholder/)
    expect(() => renderAirtelOtpMessage("123456", "{#var#} and {#var#}")).toThrowError(/placeholder/)
    expect(renderAirtelOtpMessage("123456", "Code {#var#}.")).toBe("Code 123456.")
  })

  it("fails closed while the API contract is unconfirmed (the shipped default)", async () => {
    expect(() => airtelProvider.assertConfigured()).toThrowError(/not confirmed/)
    await expect(airtelProvider.send({ phoneE164: PHONE, code: CODE })).rejects.toMatchObject({
      category: "unconfirmed_spec",
    })
    expect(airtelProvider.diagnostics?.().configured).toBe(false)
  })
})

describe("Airtel provider: log hygiene", () => {
  it("never logs the OTP, the password, the full number or the rendered message", async () => {
    const lines: string[] = []
    vi.spyOn(console, "log").mockImplementation((line) => void lines.push(String(line)))
    vi.spyOn(console, "warn").mockImplementation((line) => void lines.push(String(line)))

    await sendWith(vi.fn(async () => jsonResponse({ status: "SUCCESS", messageId: "ok" })) as unknown as typeof fetch)
    await failure(
      vi.fn(async () => jsonResponse({ status: "FAILED", code: `bad ${CODE} ${PHONE} ${ENV.AIRTEL_IQ_PASSWORD}` })) as unknown as typeof fetch,
    )

    const output = lines.join("\n")
    expect(output).toContain("otp.airtel.accepted")
    expect(output).toContain("otp.airtel.rejected")
    expect(output).not.toContain(CODE)
    expect(output).not.toContain(ENV.AIRTEL_IQ_PASSWORD)
    expect(output).not.toContain(PHONE)
    expect(output).not.toContain("Land2Land OTP")
  })
})
