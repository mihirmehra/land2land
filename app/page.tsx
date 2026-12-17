import { Suspense } from "react"
import { headers } from "next/headers"
import dynamic from "next/dynamic"
import MedianHomePage from "@/components/mobile/median-home-page"
import BannerImage from "@/components/sections/banner-image"
import { isMedianUserAgent } from "@/lib/median-server"
import { LAND_TYPES, type LandType } from "@/lib/models"

// Lazy load AdvancedSearch but keep it visible above fold with SSR
const AdvancedSearch = dynamic(() => import("@/components/sections/advanced-search"), {
  ssr: true,
  loading: () => (
    <div className="relative -mt-10 z-10 max-w-5xl mx-auto px-4">
      <div className="bg-white rounded-2xl shadow-2xl overflow-hidden min-h-[220px] md:min-h-[200px] animate-pulse">
        <div className="p-6 md:p-8">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-9 h-9 bg-gray-200 rounded-lg" />
            <div>
              <div className="h-5 w-48 bg-gray-200 rounded mb-1" />
              <div className="h-3 w-36 bg-gray-100 rounded" />
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1 h-14 bg-gray-100 rounded-xl" />
            <div className="h-14 w-32 bg-primary/20 rounded-xl" />
          </div>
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
    <main>
      {/* Critical above-the-fold content - loads immediately */}
      <BannerImage />
      <AdvancedSearch />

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
