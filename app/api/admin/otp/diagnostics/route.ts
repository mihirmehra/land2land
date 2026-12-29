import { NextResponse } from "next/server"
import { requireAdminApi } from "@/lib/api-auth"
import { requireAdmin } from "@/lib/auth"
import { getDatabase } from "@/lib/mongodb"
import { getOtpProvider, OTP_CHALLENGES } from "@/lib/otp-auth"
import { airtelProvider } from "@/lib/otp-auth/providers/airtel"
import { twilioProvider } from "@/lib/otp-auth/providers/twilio"
import { twoFactorProvider } from "@/lib/otp-auth/providers/two-factor"
import type { OtpProvider } from "@/lib/otp-auth/providers/types"

export const dynamic = "force-dynamic"

function describe(provider: OtpProvider) {
  const details = provider.diagnostics?.() ?? { configured: false, missing: [], notes: ["No diagnostics available."] }
  return { name: provider.name, ...details }
}

/** Admin-only OTP health: configuration status (names only, never values) and recent delivery-state counts. */
export async function GET() {
  try {
    const auth = await requireAdminApi("settings.manage")
    if (!auth.ok) return auth.response
  } catch (error) {
    const forbidden = error instanceof Error && error.message === "Forbidden"
    return NextResponse.json({ error: forbidden ? "Forbidden" : "Unauthorized" }, { status: forbidden ? 403 : 401 })
  }

  let selected: string | null = null
  let selectedError: string | null = null
  try {
    selected = getOtpProvider().name
  } catch (error) {
    selectedError = error instanceof Error ? error.message : "OTP provider is not configured."
  }

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000)
  const deliveryStates = await getDatabase()
    .then((db) =>
      db
        .collection(OTP_CHALLENGES)
        .aggregate<{ _id: { state: string; category?: string }; count: number }>([
          { $match: { created_at: { $gte: since } } },
          { $group: { _id: { state: "$delivery_state", category: "$error_category" }, count: { $sum: 1 } } },
        ])
        .toArray(),
    )
    .then((rows) => rows.map((row) => ({ state: row._id.state, category: row._id.category ?? null, count: row.count })))
    .catch(() => null)

  return NextResponse.json({
    selectedProvider: selected,
    selectionError: selectedError,
    providers: [airtelProvider, twilioProvider, twoFactorProvider].map(describe),
    deliveryReportsConfigured: Boolean(process.env.OTP_DLR_WEBHOOK_SECRET?.trim()),
    last24Hours: deliveryStates,
    note: "PROVIDER_ACCEPTED means the provider acknowledged the request, not that the handset received the SMS.",
  })
}
