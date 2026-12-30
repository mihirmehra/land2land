import Link from "next/link"
import { CheckCircle2, ArrowRight } from "lucide-react"
import Header from "@/components/layout/header"
import LandTypeListings from "@/components/land/land-type-listings"
import CategoryFAQs from "@/components/land/category-faqs"
import BreadcrumbJsonLd from "@/components/seo/breadcrumb-json-ld"
import { LAND_TYPE_LIST, LAND_TYPE_CONTENT } from "@/lib/land-types-content"
import { getCategoryFAQs, type CategoryFAQ } from "@/lib/category-faqs"
import type { LandType } from "@/lib/models"

export interface LandTypePageContent {
  /** Land type key used to load listings and FAQs. */
  type: LandType
  /** URL slug, e.g. "agricultural" -> /land/agricultural */
  slug: string
  /** Name shown in the breadcrumb and used in listing empty states. */
  label: string
  heroImage: string

  heroTitle: string
  heroTagline: string
  browseButtonLabel: string
  listButtonLabel: string

  aboutHeading: string
  aboutText: string

  highlightsHeading: string
  highlights: string[]

  featuredHeading: string
  viewAllLabel: string

  faqEyebrow: string
  faqHeading: string
  faqIntro: string
  /** Optional. When omitted, the category FAQs from lib/category-faqs.ts are used. */
  faqs?: CategoryFAQ[]

  exploreHeading: string
}

export default function LandTypePageTemplate({ content }: { content: LandTypePageContent }) {
  const otherTypes = LAND_TYPE_LIST.filter((t) => t.slug !== content.slug)
  const fallbackFaqs = LAND_TYPE_CONTENT[content.type].faqs.map((faq) => ({
    question: faq.question,
    answer: faq.answer,
    points: [],
  }))
  const faqs = content.faqs ?? getCategoryFAQs(content.type) ?? fallbackFaqs

  return (
    <main className="min-h-screen flex flex-col">
      <Header />
      <BreadcrumbJsonLd
        items={[
          { name: "Home", url: "https://land2land.com/" },
          { name: content.label, url: `https://land2land.com/land/${content.slug}` },
        ]}
      />

      {/* Hero */}
      <section className="relative bg-[#125007]">
        <div className="absolute inset-0">
          <img
            src={content.heroImage || "/placeholder.svg"}
            alt={content.label}
            className="h-full w-full object-cover opacity-30"
          />
        </div>
        <div className="relative max-w-7xl mx-auto px-4 py-20 md:py-28">
          <nav aria-label="Breadcrumb" className="text-sm text-white/80 mb-4">
            <Link href="/" className="hover:text-white">
              Home
            </Link>
            <span className="mx-2">/</span>
            <span className="text-white">{content.label}</span>
          </nav>
          <h1 className="text-4xl md:text-5xl font-bold text-white mb-4 text-balance">{content.heroTitle}</h1>
          <p className="text-lg text-white/90 max-w-2xl text-text-lg text-white/90 max-w-2xl text-pretty whitespace-pre-line">{content.heroTagline}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href={`/properties?property_type=${content.type}`}
              className="inline-flex items-center gap-2 bg-white text-[#125007] px-5 py-3 rounded-lg font-semibold hover:bg-white/90 transition"
            >
              {content.browseButtonLabel}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/sell"
              className="inline-flex items-center gap-2 border border-white/60 text-white px-5 py-3 rounded-lg font-semibold hover:bg-white/10 transition"
            >
              {content.listButtonLabel}
            </Link>
          </div>
        </div>
      </section>

      {/* Intro + highlights */}
      <section className="max-w-7xl mx-auto px-4 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2">
            <h2 className="text-2xl font-bold text-foreground mb-3">{content.aboutHeading}</h2>
            <p className="text-muted-foreground leading-relaxed">{content.aboutText}</p>
          </div>
          <div className="bg-muted/50 rounded-xl p-6">
            <h3 className="font-semibold text-foreground mb-4">{content.highlightsHeading}</h3>
            <ul className="space-y-3">
              {content.highlights.map((h) => (
                <li key={h} className="flex items-start gap-2 text-sm text-muted-foreground">
                  <CheckCircle2 className="h-4 w-4 text-[#125007] mt-0.5 shrink-0" />
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Listings */}
      <section className="max-w-7xl mx-auto px-4 pb-12 w-full">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-foreground">{content.featuredHeading}</h2>
          <Link
            href={`/properties?property_type=${content.type}`}
            className="text-sm font-semibold text-[#125007] hover:underline inline-flex items-center gap-1"
          >
            {content.viewAllLabel} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <LandTypeListings landType={content.type} label={content.label} />
      </section>

      {/* FAQ */}
      <section className="border-t border-border bg-muted/40 py-14">
        <div className="mx-auto max-w-4xl px-4">
          <div className="mb-8 text-center">
            <p className="mb-2 text-sm font-semibold uppercase tracking-[0.18em] text-[#125007]">
              {content.faqEyebrow}
            </p>
            <h2 className="text-2xl font-bold text-foreground md:text-3xl">{content.faqHeading}</h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">{content.faqIntro}</p>
          </div>
          <CategoryFAQs faqs={faqs} />
        </div>
      </section>

      {/* Explore other types */}
      <section className="max-w-7xl mx-auto px-4 py-12 w-full">
        <h2 className="text-2xl font-bold text-foreground mb-6">{content.exploreHeading}</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {otherTypes.map((t) => (
            <Link
              key={t.slug}
              href={`/land/${t.slug}`}
              className="group border border-border rounded-xl p-5 hover:border-[#125007] hover:shadow-md transition text-center"
            >
              <span className="block font-semibold text-foreground group-hover:text-[#125007] transition-colors text-sm">
                {t.label}
              </span>
              <span className="block text-xs text-muted-foreground mt-1 line-clamp-2">{t.tagline}</span>
            </Link>
          ))}
        </div>
      </section>
    </main>
  )
}
