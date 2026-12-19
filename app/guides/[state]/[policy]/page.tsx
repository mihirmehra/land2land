import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowRight, CheckCircle2 } from "lucide-react"
import { Content } from "v0-cms/react"
import { BackToGuides, Breadcrumbs, GuideHero, OfficialPortalNote } from "@/components/guides/guide-ui"
import { cms } from "@/lib/cms"
import { getPolicyBySlug, getStateBySlug, INDIAN_STATES, LAND_POLICY_GUIDES } from "@/lib/land-guides"

type RouteParams = { params: Promise<{ state: string; policy: string }> }

export async function generateStaticParams() {
  const articles = await cms.getEntries("guides")
  return [
    ...INDIAN_STATES.flatMap((state) => LAND_POLICY_GUIDES.map((policy) => ({ state: state.slug, policy: policy.slug }))),
    ...articles.filter((article) => article.data.status === "published").map((article) => ({ state: article.data.state, policy: article.slug })),
  ]
}

export async function generateMetadata({ params }: RouteParams): Promise<Metadata> {
  const { state: stateSlug, policy: policySlug } = await params
  const state = getStateBySlug(stateSlug)
  if (!state) return { title: "Land Guide | Land2Land" }
  const article = await cms.getEntry("guides", policySlug)
  if (article?.data.status === "published" && article.data.state === state.slug) {
    return {
      title: `${article.data.seoTitle ?? article.title} | Land2Land`,
      description: article.data.description,
      alternates: { canonical: `https://land2land.com/guides/${state.slug}/${article.slug}` },
    }
  }
  const policy = getPolicyBySlug(policySlug)
  if (!policy) return { title: "Land Guide | Land2Land" }
  return {
    title: `${policy.title} in ${state.name} | Land2Land`,
    description: `${policy.summary} Review what to verify for a land parcel in ${state.name}.`,
    alternates: { canonical: `https://land2land.com/guides/${state.slug}/${policy.slug}` },
  }
}

export default async function LandPolicyDetailPage({ params }: RouteParams) {
  const { state: stateSlug, policy: policySlug } = await params
  const state = getStateBySlug(stateSlug)
  if (!state) notFound()
  const article = await cms.getEntry("guides", policySlug)
  if (article?.data.status === "published" && article.data.state === state.slug) {
    return (
        <main className="min-h-screen bg-background">
          <GuideHero eyebrow={`${state.name} · land article`} title={article.title} description={article.data.description ?? `A practical guide to researching land in ${state.name}.`} />
          <Breadcrumbs items={[{ label: "Land guides", href: "/guides" }, { label: state.name, href: `/guides/${state.slug}` }, { label: article.title }]} />
          <article className="mx-auto grid max-w-6xl gap-8 px-4 py-8 md:px-6 md:py-12 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="min-w-0">
              <BackToGuides href={`/guides/${state.slug}`} label={`All ${state.name} guides`} />
              <div className="guide-article-content mt-6 min-w-0 rounded-2xl border border-border bg-card p-5 shadow-sm md:p-8">
                <Content markdown={article.body} />
              </div>
              <aside className="mt-6 rounded-2xl border border-primary/20 bg-primary/5 p-5">
                <h2 className="font-semibold text-foreground">Verify before you act</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">This article is general information, not legal advice or a definitive statement of current {state.name} law. Confirm details for the specific parcel with the relevant authority and an independent local property lawyer.</p>
              </aside>
            </div>
            <div className="flex flex-col gap-5 lg:pt-1"><OfficialPortalNote stateSlug={state.slug} stateName={state.name} /></div>
          </article>
        </main>
    )
  }
  const policy = getPolicyBySlug(policySlug)
  if (!policy) notFound()

  return (
    <main className="min-h-screen bg-background">
      <GuideHero eyebrow={`${state.name} · land guide`} title={`${policy.title} in ${state.name}`} description={policy.summary} />
      <Breadcrumbs items={[{ label: "Land guides", href: "/guides" }, { label: state.name, href: `/guides/${state.slug}` }, { label: policy.title }]} />
      <article className="mx-auto grid max-w-6xl gap-8 px-4 py-8 md:px-6 md:py-12 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          <BackToGuides href={`/guides/${state.slug}`} label={`All ${state.name} guides`} />
          <section className="mt-6 rounded-2xl border border-border bg-card p-5 shadow-sm md:p-8">
            <h2 className="text-xl font-bold text-foreground">What to know</h2>
            <p className="mt-3 text-base leading-relaxed text-muted-foreground">{policy.overview}</p>
            <h2 className="mt-8 text-xl font-bold text-foreground">What to verify in {state.name}</h2>
            <ul className="mt-4 flex flex-col gap-4">
              {policy.checklist.map((item) => <li key={item} className="flex items-start gap-3 text-sm leading-relaxed text-muted-foreground"><CheckCircle2 aria-hidden="true" size={19} className="mt-0.5 shrink-0 text-primary" />{item}</li>)}
            </ul>
            <h2 className="mt-8 text-xl font-bold text-foreground">Documents and records to gather</h2>
            <ul className="mt-4 flex flex-col gap-3">
              {policy.records.map((item) => <li key={item} className="flex items-start gap-3 text-sm leading-relaxed text-muted-foreground"><span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />{item}</li>)}
            </ul>
          </section>
          <aside className="mt-6 rounded-2xl border border-primary/20 bg-primary/5 p-5 md:p-6">
            <h2 className="font-semibold text-foreground">Before you make a decision</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">This page is a general due-diligence guide, not legal advice or a definitive description of current {state.name} law. Rules can change and may vary by district, parcel, buyer, and land classification. Get written confirmation from the competent authority and independent advice from a local property lawyer.</p>
          </aside>
          <Link href="/bigha-to-acre" className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Need a quick area conversion? Open Bigha to Acre <ArrowRight aria-hidden="true" size={16} /></Link>
        </div>
        <div className="flex flex-col gap-5 lg:pt-1"><OfficialPortalNote stateSlug={state.slug} stateName={state.name} /></div>
      </article>
    </main>
  )
}
