
"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import useSWR from "swr"
import {
  ArrowRight,
  Heart,
  MapPin,
  Maximize2,
  Map,
  ShieldCheck,
} from "lucide-react"
import { formatPriceRange, getPropertyUrl } from "@/lib/utils"

interface ListingSummary {
  _id: string
  slug?: string | null
  property_name?: string
  main_thumbnail?: string
  images?: string[]
  address?: string
  neighborhood?: string
  city?: string
  property_type?: string
  is_featured?: boolean
  is_verified?: boolean
  state?: string
  area_value?: number | string
  area_unit?: string
  area_sqft?: number
  price_range?: string
  lowest_price?: number | null
  max_price?: number | null
}

interface ListingResponse {
  properties: ListingSummary[]
}

interface MedianPropertyFeedProps {
  title: string
  description: string
  href: string
  endpoint: string
  emptyMessage: string
  layout?: "carousel" | "grid"
}

const fetcher = async (url: string): Promise<ListingResponse> => {
  const response = await fetch(url)

  if (!response.ok) {
    throw new Error("Could not load listings")
  }

  return response.json()
}

function PropertyCard({ listing }: { listing: ListingSummary }) {
  const [isSaved, setIsSaved] = useState(false)

  const image = listing.main_thumbnail || listing.images?.[0]

  const location = [
    listing.neighborhood || listing.city || listing.address,
    listing.state,
  ]
    .filter(Boolean)
    .join(", ")

  const area = listing.area_value
    ? `${listing.area_value} ${listing.area_unit || "acre"}`
    : listing.area_sqft
      ? `${listing.area_sqft.toLocaleString("en-IN")} sqft`
      : null

  const price =
    listing.price_range ||
    formatPriceRange(listing.lowest_price, listing.max_price) ||
    "Price on request"

  // Read saved properties after the component mounts.
  useEffect(() => {
    try {
      const saved: ListingSummary[] = JSON.parse(
        localStorage.getItem("favoriteProperties") || "[]"
      )

      setIsSaved(
        saved.some((property) => property._id === listing._id)
      )
    } catch {
      setIsSaved(false)
    }
  }, [listing._id])

  // Preserve the existing saved-properties functionality.
  const toggleSaved = () => {
    try {
      const saved: ListingSummary[] = JSON.parse(
        localStorage.getItem("favoriteProperties") || "[]"
      )

      const alreadySaved = saved.some(
        (property) => property._id === listing._id
      )

      const next = alreadySaved
        ? saved.filter((property) => property._id !== listing._id)
        : [...saved, listing]

      localStorage.setItem(
        "favoriteProperties",
        JSON.stringify(next)
      )

      setIsSaved(!alreadySaved)
    } catch {
      setIsSaved(false)
    }
  }

  return (
    <article className="group relative h-full overflow-hidden rounded-[16px] border border-[#edf0ed] bg-white shadow-[0_4px_14px_rgba(20,40,25,0.08)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_8px_20px_rgba(20,40,25,0.12)]">

      {/* Property Image */}
      <Link
        href={getPropertyUrl(listing)}
        className="flex h-full flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        <div className="relative aspect-[2.2/1] w-full overflow-hidden bg-muted">

          {image ? (
            <img
              src={image}
              alt={listing.property_name || "Land listing"}
              loading="lazy"
              decoding="async"
              className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-[1.05]"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center">
              <Map className="size-11 text-primary/30" aria-hidden="true" />
            </div>
          )}

          {/* Image overlay */}
          <div
            className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/30 to-transparent"
            aria-hidden="true"
          />

          {listing.is_verified && (
            <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#12a84f] to-[#07843b] px-2.5 py-1.5 text-[10px] font-bold tracking-wide text-white shadow-[0_2px_7px_rgba(0,100,45,0.2)]">
              <ShieldCheck className="size-3" aria-hidden="true" />
              Verified
            </span>
          )}
        </div>

        {/* Property Information */}
        <div className="flex flex-1 flex-col gap-1.5 p-2 sm:min-h-[88px] sm:p-3.5">

          {/* Property Name */}
          <h3 className="line-clamp-2 min-h-[2.6em] text-[13px] font-bold leading-[1.3] tracking-[-0.02em] text-foreground sm:text-[15px]">
            {listing.property_name || "Land listing"}
          </h3>

          {/* Property Location */}
          {location && (
            <p className="flex min-w-0 items-center gap-1 text-[12px] leading-[1.35] font-medium text-muted-foreground sm:text-xs">
              <MapPin
                className="size-3.5 shrink-0 text-primary"
                aria-hidden="true"
              />
              <span className="truncate">{location}</span>
            </p>
          )}

          {/* Area and Price */}
          <div className="mt-auto flex flex-col items-start gap-1 border-t border-border/70 pt-1.5 sm:flex-row sm:items-end sm:justify-between">

            {area ? (
              <span className="flex min-w-0 items-center gap-1 text-[12px] font-medium leading-[1.35] text-muted-foreground sm:text-xs">
                <Maximize2
                  className="size-3.5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span className="truncate">{area}</span>
              </span>
            ) : (
              <span />
            )}

              <p className="min-w-0 text-[16px] font-bold leading-tight tracking-[-0.02em] text-primary sm:text-base">
              {price}
            </p>
          </div>
        </div>
      </Link>

      {/* Save / Favourite Button */}
      <button
        type="button"
        onClick={toggleSaved}
        aria-label={
          isSaved
            ? `Remove ${listing.property_name || "property"} from saved properties`
            : `Save ${listing.property_name || "property"}`
        }
        aria-pressed={isSaved}
        className="absolute right-2 top-2 flex size-10 items-center justify-center rounded-full border border-white/80 bg-white/95 text-foreground shadow-[0_3px_12px_rgba(20,40,25,0.12)] backdrop-blur-sm transition-all duration-200 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-95"
      >
        <Heart
          className={`size-[17px] transition-colors ${
            isSaved
              ? "fill-primary text-primary"
              : "text-foreground"
          }`}
          aria-hidden="true"
        />
      </button>
    </article>
  )
}

// Loading Skeleton
function PropertyCardSkeleton({
  layout,
}: {
  layout: "carousel" | "grid"
}) {
  return (
    <div
      className={`overflow-hidden rounded-[20px] border border-border/60 bg-card ${
        layout === "carousel"
          ? "w-[78vw] max-w-[17rem] shrink-0"
          : "w-full"
      }`}
    >
      <div className="aspect-[2.2/1] animate-pulse bg-muted" />

      <div className="flex flex-1 flex-col gap-1.5 p-2 sm:min-h-[88px] sm:p-3.5">
        <div className="h-3 w-3/4 animate-pulse rounded bg-muted" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
        <div className="mt-auto flex justify-between border-t border-border pt-1.5">
          <div className="h-3 w-1/4 animate-pulse rounded bg-muted" />
          <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
        </div>
      </div>
    </div>
  )
}

export default function MedianPropertyFeed({
  title,
  description,
  href,
  endpoint,
  emptyMessage,
  layout = "carousel",
}: MedianPropertyFeedProps) {
  const { data, error, isLoading } = useSWR<ListingResponse>(
    endpoint,
    fetcher,
    {
      revalidateOnFocus: false,
    }
  )

  const listings = data?.properties ?? []

  const headingId = `${title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")}-heading`

  return (
    <section
      aria-labelledby={headingId}
      className="pb-3 pt-5 sm:py-5"
    >
      {/* Section Header */}
      <div className="mb-3 flex items-center justify-between gap-3 px-[18px] sm:mb-3 sm:px-6">

        <div className="min-w-0">
          <h2
            id={headingId}
            className="border-l-4 border-primary pl-2 text-[18px] font-bold leading-tight tracking-[-0.03em] text-foreground sm:pl-3 sm:text-[21px]"
          >
            {title}
          </h2>

          {description && (
            <p className="mt-1 pl-3 text-[12px] leading-[1.35] text-muted-foreground sm:text-xs">
              {description}
            </p>
          )}
        </div>

        <Link
          href={href}
          className="flex min-h-8 shrink-0 items-center gap-1 rounded-full px-2 text-[12px] font-bold text-primary transition-colors hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-10 sm:text-xs"
        >
          See All
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>

      {/* Loading State */}
      {isLoading ? (
        <div
          className={
            layout === "grid"
              ? "grid grid-cols-2 gap-2.5 px-[18px] sm:gap-4 sm:px-6"
              : "scrollbar-hide flex gap-3 overflow-hidden px-[18px] sm:px-6"
          }
          aria-label={`Loading ${title.toLowerCase()}`}
          aria-busy="true"
        >
          {[0, 1].map((item) => (
            <PropertyCardSkeleton
              key={item}
              layout={layout}
            />
          ))}
        </div>
      ) : error ? (
        /* Error State */
        <div
          role="alert"
          className="mx-5 rounded-2xl border border-border bg-card px-4 py-5 text-center sm:mx-6"
        >
          <p className="text-sm font-semibold text-foreground">
            Unable to load properties
          </p>

          <p className="mt-1 text-xs text-muted-foreground">
            Listings are temporarily unavailable. Please try again shortly.
          </p>
        </div>
      ) : listings.length > 0 ? (
        /* Property Listings */
        <div
          className={
            layout === "grid"
              ? "grid grid-cols-2 gap-2.5 px-[18px] sm:gap-4 sm:px-6"
              : "scrollbar-hide flex snap-x snap-mandatory gap-3 overflow-x-auto px-[18px] pb-2 sm:gap-4 sm:px-6"
          }
        >
          {listings.map((listing) => (
            <div
              key={listing._id}
              className={
                layout === "grid"
                  ? "min-w-0"
                  : "w-[78vw] max-w-[17rem] shrink-0 snap-start"
              }
            >
              <PropertyCard listing={listing} />
            </div>
          ))}
        </div>
      ) : (
        /* Empty State */
        <div className="mx-5 rounded-2xl border border-dashed border-border bg-card px-4 py-6 text-center sm:mx-6">
          <Map className="mx-auto size-8 text-primary/35" aria-hidden="true" />

          <p className="mt-2 text-sm font-semibold text-foreground">
            No properties available
          </p>

          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {emptyMessage}
          </p>
        </div>
      )}
    </section>
  )
}
