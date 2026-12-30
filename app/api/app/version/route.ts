import { NextResponse } from "next/server"
import { getDatabase } from "@/lib/mongodb"
import { normalizeStoredConfig, type UpdatePlatform } from "@/lib/app-version"

export const dynamic = "force-dynamic"

const NO_STORE = { "Cache-Control": "no-store, max-age=0" }
const DISABLED = { enabled: false }

/**
 * Public, read-only update information for one native platform. Only the fields
 * the in-app dialog needs are returned; no admin, audit or identity data.
 */
export async function GET(request: Request) {
  const platform = new URL(request.url).searchParams.get("platform")
  if (platform !== "android" && platform !== "ios") {
    return NextResponse.json({ error: "platform must be android or ios." }, { status: 400, headers: NO_STORE })
  }

  try {
    const db = await getDatabase()
    const stored = await db.collection("app_update_settings").findOne({ _id: "default" } as any)
    const config = normalizeStoredConfig(stored)[platform as UpdatePlatform]
    if (!config.enabled) return NextResponse.json(DISABLED, { headers: NO_STORE })

    return NextResponse.json(
      {
        enabled: true,
        latest_version: config.latest_version,
        minimum_version: config.minimum_version,
        store_url: config.store_url,
        release_notes: config.release_notes,
      },
      { headers: NO_STORE },
    )
  } catch {
    // A failed lookup must never block users, so report "no update".
    return NextResponse.json(DISABLED, { headers: NO_STORE })
  }
}
