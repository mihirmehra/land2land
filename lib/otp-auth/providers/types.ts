export type OtpProviderName = "airtel" | "twilio" | "2factor"

export class OtpProviderError extends Error {
  constructor(
    message: string,
    readonly kind: "config" | "delivery" | "unsupported",
  ) {
    super(message)
    this.name = "OtpProviderError"
  }
}

export interface OtpProvider {
  name: OtpProviderName
  /**
   * True when the provider generates and checks the code itself (Twilio Verify).
   * False when Land2Land generates the code and stores only its HMAC.
   */
  managesCode: boolean
  supportsInternational: boolean
  /** Throws OtpProviderError("config") when required env vars are missing. */
  assertConfigured(): void
  send(input: { phoneE164: string; code?: string }): Promise<{ providerRef?: string }>
  check?(input: { phoneE164: string; code: string; providerRef?: string }): Promise<boolean>
}

export const PROVIDER_TIMEOUT_MS = 10_000

export function missingEnv(names: string[]): string[] {
  return names.filter((name) => !process.env[name]?.trim())
}
