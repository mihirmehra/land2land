import { NextResponse } from "next/server"
import { getDatabase } from "@/lib/mongodb"
import { DEFAULT_PLAN_CATEGORIES, ensureAgentSubscriptionIndexes } from "@/lib/agent-subscriptions"
import { planShowcasePages, SHOWCASE_COST_CREDITS } from "@/lib/subscription-plan-catalog"

export const dynamic = "force-dynamic"
export const revalidate = 0

type PublicPlanSource = { plan_code: string; name: string; showcase_credits?: number; showcase_credit_unit?: string; showcase_unlimited?: boolean; showcase_enabled?: boolean; display_order?: number; status?: string; legacy?: boolean }

export async function GET() {
  try {
    const db = await getDatabase()
    await ensureAgentSubscriptionIndexes(db)
    const stored = await db.collection<PublicPlanSource>("subscription_plans")
      .find({ status: "active", legacy: { $ne: true }, plan_code: { $ne: "free" } })
      .project<PublicPlanSource>({ plan_code: 1, name: 1, showcase_credits: 1, showcase_credit_unit: 1, showcase_unlimited: 1, showcase_enabled: 1, display_order: 1, status: 1 })
      .sort({ display_order: 1 })
      .toArray()
    const source: PublicPlanSource[] = stored.length ? stored : DEFAULT_PLAN_CATEGORIES.filter((plan) => plan.plan_code !== "free" && plan.legacy !== true)
    return NextResponse.json({
      creditsPerShowcase: SHOWCASE_COST_CREDITS,
      plans: source.map((plan) => {
        const pages = planShowcasePages(plan)
        return {
          code: plan.plan_code,
          name: plan.name,
          showcaseUnlimited: pages === "unlimited",
          showcasePages: pages === "unlimited" ? null : pages,
          showcaseCredits: pages === "unlimited" ? 0 : pages * SHOWCASE_COST_CREDITS,
        }
      }),
    })
  } catch (error) {
    console.error("[subscription/plans] Could not load public plan benefits:", error)
    return NextResponse.json({ error: "Plan benefits are temporarily unavailable." }, { status: 503 })
  }
}
