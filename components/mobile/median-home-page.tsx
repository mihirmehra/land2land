import Link from "next/link"
import {
  ArrowRight,
  House,
  Landmark,
  Trees,
  MapPinned,
  HandCoins,
  Scale,
  Globe,
  Search,
  SlidersHorizontal,
  Sprout,
} from "lucide-react"
import type { ComponentType, SVGProps } from "react"
import type { LandType } from "@/lib/models"
import { AgriculturalIcon, FarmhouseIcon, ResidentialIcon, CommercialIcon, IndustrialIcon } from "@/components/icons/property-category-icons"
import MedianPopularLocations from "@/components/mobile/median-popular-locations"
import MedianPromoCarousel from "@/components/mobile/median-promo-carousel"
import MedianPropertyFeed from "@/components/mobile/median-property-feed"

const categories: Array<{ name: string; value: LandType; icon: ComponentType<SVGProps<SVGSVGElement>> }> = [
  { name: "Agricultural", value: "agricultural", icon: AgriculturalIcon },
  { name: "Farmhouse", value: "farmland", icon: FarmhouseIcon },
  { name: "Residential", value: "residential_plot", icon: ResidentialIcon },
  { name: "Commercial", value: "commercial_plot", icon: CommercialIcon },
  { name: "Industrial", value: "industrial", icon: IndustrialIcon },
  { name: "Vacant Land", value: "vacant", icon: Trees },
  { name: "Abadi Land", value: "abadi_land", icon: Landmark },
]

const landServices = [
  { title: "Buy Land", description: "Explore current land listings.", href: "/properties", icon: MapPinned },
  { title: "Sell Land", description: "List a property for buyers.", href: "/sell", icon: HandCoins },
  { title: "Legal Help", description: "Review land records and documents.", href: "/services/legal", icon: Scale },
  { title: "Home Loan", description: "Explore property financing options.", href: "/services/home-loans", icon: House },
  { title: "NRI Services", description: "Property support for NRIs.", href: "/services/nri", icon: Globe },
]

export default function MedianHomePage({ activeCategory }: { activeCategory: LandType | null }) {
  const feedParams = new URLSearchParams({ limit: "4", sort: "newest" })
  const viewAllParams = new URLSearchParams({ sort: "newest" })

  if (activeCategory) {
    feedParams.set("property_type", activeCategory)
    viewAllParams.set("property_type", activeCategory)
  }

  return (
    <main className="land-app-home mx-auto min-h-screen w-full max-w-5xl overflow-x-clip bg-background pb-2 text-foreground">
      <section aria-labelledby="app-home-title" className="px-[18px] pb-0 pt-4 sm:px-6 sm:pt-5 lg:px-10">
        <p className="flex items-center gap-1.5 text-[13px] font-semibold leading-[1.4] tracking-[-0.02em] text-muted-foreground sm:text-sm">
          <Sprout className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
          Explore land that fits your plans
        </p>

        <h1 id="app-home-title" className="mt-1.5 text-[24px] font-bold leading-[1.15] tracking-[-0.04em] text-foreground sm:text-[36px]">
          Find your place to{" "}
          <span className="relative inline-block text-primary after:absolute after:-bottom-1 after:left-0 after:h-[3px] after:w-full after:rounded-full after:bg-primary/35">
            grow.
          </span>
        </h1>
        <p className="mt-1.5 max-w-[34rem] text-[13px] leading-[1.4] text-muted-foreground sm:text-sm sm:leading-relaxed">
          Discover land opportunities and find the right property for your future.
        </p>

        <form
          action="/properties"
          method="get"
          role="search"
          className="mt-4 flex h-[46px] w-full min-w-0 items-center gap-1.5 rounded-full border border-[#e8eee8] bg-white p-1 shadow-[0_4px_14px_rgba(25,55,30,0.07)] transition focus-within:border-primary/40 focus-within:ring-2 focus-within:ring-primary/15"
        >
          <Search className="ml-2 size-[18px] shrink-0 text-primary" aria-hidden="true" />
          <label htmlFor="app-land-search" className="sr-only">Search land, plots, and locations</label>
          <input
            id="app-land-search"
            name="search"
            type="search"
            placeholder="Search land or location..."
            autoComplete="off"
            className="min-w-0 flex-1 bg-transparent px-1 py-2 text-[13px] font-medium outline-none placeholder:font-normal placeholder:text-muted-foreground"
          />
          <span className="h-7 w-px shrink-0 bg-border" aria-hidden="true" />
          <Link
            href="/properties?showFilters=true"
            aria-label="Open property filters"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#eef5ed] text-primary transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <SlidersHorizontal className="size-[18px]" aria-hidden="true" />
          </Link>
        </form>
      </section>

      <section aria-label="Browse land categories" className="pb-0 pt-4">
        <div className="scrollbar-hide flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain px-[18px] pb-1 sm:gap-5 sm:px-6 lg:px-10">
          {categories.map(({ name, value, icon: Icon }) => {
            const selected = activeCategory === value || (!activeCategory && value === "agricultural")
            const href = selected ? "/" : `/?property_type=${encodeURIComponent(value)}`

            return (
              <Link
                key={value}
                href={href}
                aria-current={activeCategory === value ? "page" : undefined}
                aria-label={`${name}${activeCategory === value ? ", selected filter. Tap again to clear" : ", filter latest properties"}`}
                className="group flex w-[86px] shrink-0 snap-start flex-col items-center gap-1.5 rounded-xl py-0.5 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className={`flex size-12 items-center justify-center rounded-[16px] border transition-all group-active:scale-95 ${selected ? "l2l-category-icon-active border-transparent text-white" : "l2l-category-icon border-[#e5eee4] text-primary group-hover:bg-primary/10"}`}>
                  <Icon {...(value === "vacant" || value === "abadi_land" ? { className: "size-6", strokeWidth: 1.9 } : {})} aria-hidden="true" />
                </span>
                <span className={`min-h-4 whitespace-nowrap text-[12px] font-semibold leading-tight ${selected ? "text-primary" : "text-muted-foreground"}`}>
                  {name}
                </span>
                {selected && <span className="-mt-0.5 h-[3px] w-8 rounded-full bg-primary" aria-hidden="true" />}
              </Link>
            )
          })}
        </div>
      </section>

      <section aria-label="Explore land listings" className="px-[18px] pb-1 pt-5 sm:px-6 sm:py-2 lg:px-10">
        <MedianPromoCarousel />
      </section>

      <section className="mt-0">
        <MedianPropertyFeed
          title="Latest Properties"
          description={activeCategory ? "Recently added listings in this land category." : "Recently added land listings."}
          href={`/properties?${viewAllParams.toString()}`}
          endpoint={`/api/properties?${feedParams.toString()}`}
          emptyMessage="No public listings are available right now. Browse all land to check again later."
          layout="grid"
        />
      </section>

      <MedianPopularLocations />

      <section aria-labelledby="app-services-heading" className="px-[18px] py-3 sm:px-6 sm:py-3 lg:px-10">
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 id="app-services-heading" className="border-l-4 border-primary pl-2 text-[18px] font-bold tracking-[-0.03em] text-foreground sm:text-xl">
            Our Services
          </h2>
          <Link href="/services" className="flex min-h-8 shrink-0 items-center gap-1 rounded-full px-2 text-[12px] font-semibold text-primary transition-colors hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Explore More
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="scrollbar-hide flex snap-x snap-mandatory gap-1.5 overflow-x-auto overscroll-x-contain pb-1">
          {landServices.map(({ title, description, href, icon: Icon }) => (
            <Link
              key={title}
              href={href}
              aria-label={`${title}: ${description}`}
              className="l2l-service-card group flex min-h-[72px] w-[76px] shrink-0 snap-start flex-col items-center justify-center gap-1 rounded-[14px] border border-[#e5eee4] p-1.5 text-center shadow-sm transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Icon className="size-[18px] text-primary" strokeWidth={1.9} aria-hidden="true" />
              <span className="text-[12px] font-bold leading-tight text-foreground">{title}</span>
            </Link>
          ))}
        </div>
      </section>

      <div aria-hidden="true" className="h-3" />
    </main>
  )
}
