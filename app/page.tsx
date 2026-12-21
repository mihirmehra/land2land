import { Suspense } from "react"
import { headers } from "next/headers"
import dynamic from "next/dynamic"
import MedianHomePage from "@/components/mobile/median-home-page"
import BannerImage from "@/components/sections/banner-image"
import TrustHighlights from "@/components/sections/trust-highlights"
import CategoryChips from "@/components/sections/category-chips"
import { isMedianUserAgent } from "@/lib/median-server"
import { LAND_TYPES, type LandType } from "@/lib/models"

// Lazy load AdvancedSearch but keep it visible above fold with SSR
const AdvancedSearch = dynamic(() => import("@/components/sections/advanced-search"), {
  ssr: true,
  loading: () => (
    <div className="relative z-10 mx-auto w-[calc(100%-2.5rem)] max-w-[1600px] sm:w-[calc(100%-4rem)] lg:w-[83.5%]">
      <div className="h-11 w-36 rounded-t-2xl bg-forest/80 lg:h-[clamp(44px,2.98vw,56px)] lg:w-[clamp(140px,11.2vw,210px)]" />
      <div className="animate-pulse rounded-b-3xl rounded-tr-3xl border border-line bg-white p-3 shadow-xl sm:p-4 lg:p-[clamp(14px,0.85vw,16px)]">
        <div className="flex flex-col gap-3 md:flex-row">
          <div className="h-[52px] flex-1 rounded-2xl bg-ivory lg:h-[clamp(52px,3.72vw,70px)]" />
          <div className="h-[52px] rounded-2xl bg-brand/30 md:w-[clamp(140px,12.7vw,240px)] lg:h-[clamp(52px,3.72vw,70px)]" />
        </div>
      </div>
    </div>
  ),
})

// Force dynamic rendering to ensure fresh data on every page load
export const revalidate = 0

// Lazy load below-the-fold components for better LCP
const LandTypesBrowse = dynamic(() => import("@/components/sections/land-types-browse"), {
  ssr: true,
  loading: () => <div className="h-64 bg-white animate-pulse" />,
})

const SearchMapPromo = dynamic(() => import("@/components/sections/search-map-promo"), {
  ssr: true,
  loading: () => <div className="h-64 bg-[#f2efe9] animate-pulse" />,
})

const SellerRoadblocks = dynamic(() => import("@/components/sections/seller-roadblocks"), { ssr: true })
const UnitConverterPromo = dynamic(() => import("@/components/sections/unit-converter-promo"), { ssr: true })

const TrendingLandProperties = dynamic(() => import("@/components/sections/trending-land-properties"), {
  ssr: true,
  loading: () => <div className="h-96 bg-slate-50 animate-pulse" />,
})

const VerifiedProperties = dynamic(() => import("@/components/sections/verified-properties"), {
  ssr: true,
  loading: () => <div className="h-96 bg-white animate-pulse" />,
})

const PopularRegions = dynamic(() => import("@/components/sections/popular-regions"), {
  ssr: true,
  loading: () => <div className="h-64 bg-slate-50 animate-pulse" />,
})

const StateDocuments = dynamic(() => import("@/components/sections/state-documents"), {
  ssr: true,
  loading: () => <div className="h-96 bg-white animate-pulse" />,
})

const NewProperties = dynamic(() => import("@/components/sections/new-properties"), {
  ssr: true,
  loading: () => <div className="h-80 bg-gray-50 animate-pulse" />,
})

const PopularLocations = dynamic(() => import("@/components/sections/popular-locations"), {
  ssr: true,
  loading: () => <div className="h-40 bg-[#f8faf5] animate-pulse" />,
})

const PopularStates = dynamic(() => import("@/components/sections/popular-states"), {
  ssr: true,
  loading: () => <div className="h-64 bg-white animate-pulse" />,
})

const InvestmentOpportunities = dynamic(() => import("@/components/sections/investment-opportunities"), {
  ssr: true,
  loading: () => <div className="h-96 bg-slate-50 animate-pulse" />,
})

const WhyChooseUs = dynamic(() => import("@/components/sections/why-choose-us"), {
  ssr: true,
  loading: () => <div className="h-64 bg-slate-50 animate-pulse" />,
})

const FarmTestimonials = dynamic(() => import("@/components/sections/farm-testimonials"), {
  ssr: true,
  loading: () => <div className="h-80 bg-slate-50 animate-pulse" />,
})

const FAQs = dynamic(() => import("@/components/sections/faqs"), {
  ssr: true,
  loading: () => <div className="h-96 bg-white animate-pulse" />,
})

const CTA = dynamic(() => import("@/components/sections/cta"), {
  ssr: true,
  loading: () => <div className="h-48 bg-slate-50 animate-pulse" />,
})

const ListYourLandGuide = dynamic(() => import("@/components/sections/list-your-land"), {
  ssr: true,
  loading: () => <div className="h-48 bg-slate-50 animate-pulse" />,
})

function WebsiteHome() {
  return (
    <main className="l2l-home bg-background">
      {/* Critical above-the-fold content - loads immediately */}
      <BannerImage>
        <AdvancedSearch />
      </BannerImage>
      <TrustHighlights />
      <CategoryChips />

      {/* Fresh Land Listings — shown first, right after search */}
      <Suspense fallback={<div className="h-80 bg-[#f4f9ef] animate-pulse" />}>
        <NewProperties />
      </Suspense>

      {/* Browse by Land Type — bento grid */}
      <Suspense fallback={<div className="h-64 bg-white animate-pulse" />}>
        <LandTypesBrowse />
      </Suspense>

      {/* Verified Properties */}
      <Suspense fallback={<div className="h-96 bg-white animate-pulse" />}>
        <VerifiedProperties />
      </Suspense>

      {/* Lands For You / Browse by Region */}
      <Suspense fallback={<div className="h-64 bg-slate-50 animate-pulse" />}>
        <PopularRegions />
      </Suspense>

      {/* State-wise Document Guide */}
      <Suspense fallback={<div className="h-96 bg-white animate-pulse" />}>
        <StateDocuments />
      </Suspense>

      {/* Investment Opportunities */}
      <Suspense fallback={<div className="h-96 bg-slate-50 animate-pulse" />}>
        <InvestmentOpportunities />
      </Suspense>

      {/* Why Choose Us */}
      <Suspense fallback={<div className="h-64 bg-slate-50 animate-pulse" />}>
        <WhyChooseUs />
      </Suspense>

      {/* Testimonials */}
      <Suspense fallback={<div className="h-80 bg-slate-50 animate-pulse" />}>
        <FarmTestimonials />
      </Suspense>

      {/* FAQs */}
      <Suspense fallback={<div className="h-96 bg-white animate-pulse" />}>
        <FAQs />
      </Suspense>

      {/* CTA */}
      <Suspense fallback={<div className="h-48 bg-slate-50 animate-pulse" />}>
        <CTA />
      </Suspense>
    </main>
  )
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const [userAgent, params] = await Promise.all([
    headers().then((requestHeaders) => requestHeaders.get("user-agent")),
    searchParams,
  ])
  const isMedianApp = isMedianUserAgent(userAgent)
  const requestedType = Array.isArray(params.property_type) ? params.property_type[0] : params.property_type
  const activeCategory = LAND_TYPES.find((type) => type === requestedType) as LandType | undefined

  return isMedianApp
    ? <MedianHomePage activeCategory={activeCategory ?? null} />
    : <WebsiteHome />
}
