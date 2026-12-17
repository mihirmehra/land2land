import type { Metadata } from "next"
import { BookOpenCheck } from "lucide-react"
import { GuideHero, StateCard } from "@/components/guides/guide-ui"
import { cms } from "@/lib/cms"
import { INDIAN_STATES, LAND_POLICY_GUIDES } from "@/lib/land-guides"

export const metadata: Metadata = {
  title: "State-wise Land Guides | Land2Land",
  description: "Browse land ownership, records, conversion, registration, and due-diligence guides for ten featured Indian states.",
  alternates: { canonical: "https://land2land.com/guides" },
}

export default async function LandGuidesPage() {
  const articles = (await cms.getEntries("guides")).filter((article) => article.data.status === "published")

  return (
    <main className="min-h-screen bg-background">
      <GuideHero eyebrow="Land knowledge centre" title="State-wise land guides" description="Choose a state to explore practical checklists for land records, agricultural eligibility, conversion, registration, and other due-diligence topics." />
      <section className="mx-auto max-w-6xl px-4 py-10 md:px-6 md:py-14" aria-labelledby="states-heading">
        <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div><h2 id="states-heading" className="text-2xl font-bold text-foreground">Browse {INDIAN_STATES.length} featured states</h2><p className="mt-1 text-sm leading-relaxed text-muted-foreground">Select a state to browse its land policy guides and detailed articles.</p></div>
          <p className="text-sm font-medium text-muted-foreground">{INDIAN_STATES.length} states · policy checklists and state-specific articles</p>
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {INDIAN_STATES.map((state) => {
            const stateArticleCount = articles.filter((article) => article.data.state === state.slug).length
            return <StateCard key={state.slug} name={state.name} slug={state.slug} image={state.image} count={LAND_POLICY_GUIDES.length + stateArticleCount} />
          })}
        </div>
        <aside className="mt-10 flex items-start gap-3 rounded-2xl border border-border bg-muted/40 p-5">
          <BookOpenCheck aria-hidden="true" size={20} className="mt-0.5 shrink-0 text-primary" />
          <p className="text-sm leading-relaxed text-muted-foreground">These guides are informational checklists, not legal advice or a statement of current law. Rules can differ by district, land classification, and buyer status; confirm current requirements with the relevant state authority and a qualified local professional.</p>
        </aside>
      </section>
    </main>
  )
}
