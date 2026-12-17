import { NextResponse } from "next/server"
import { getDatabase } from "@/lib/mongodb"
import { DEFAULT_PLAN_CATEGORIES } from "@/lib/agent-subscriptions"

export const dynamic = "force-dynamic"
export const revalidate = 0

export async function GET() {
  try {
    const db = await getDatabase()
    const plans = await db.collection("subscription_plans").find({ plan_code: { $in: ["starter", "growth", "pro", "business", "premium", "enterprise"] } }).project({ plan_code: 1, name: 1, showcase_credits: 1, showcase_enabled: 1, display_order: 1, status: 1 }).sort({ display_order: 1 }).toArray()
    const source = plans.length ? plans.filter((plan) => plan.status === "active") : DEFAULT_PLAN_CATEGORIES.filter((plan) => plan.plan_code !== "free" && !["basic", "standard"].includes(plan.plan_code))
    return NextResponse.json({ plans: source.map((plan) => ({ code: plan.plan_code, name: plan.name, showcaseCredits: plan.showcase_enabled === false ? 0 : Number(plan.showcase_credits || 0) })) })
  } catch (error) {
    console.error("[subscription/plans] Could not load public plan benefits:", error)
    return NextResponse.json({ error: "Plan benefits are temporarily unavailable." }, { status: 503 })
  }
}
