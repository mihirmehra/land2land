"use client"

import Link from "next/link"
import useSWR from "swr"
import { ArrowRight, MapPin, Map as MapIcon } from "lucide-react"

interface LocationItem {
  city: string
  state: string
  image?: string
  count: number
}

interface LocationResponse {
  locations: LocationItem[]
}

const fetcher = async (url: string): Promise<LocationResponse> => {
  const response = await fetch(url)

  if (!response.ok) {
    throw new Error("Could not load locations")
  }

  return response.json()
}

function LocationSkeleton() {
  return (
    <div className="scrollbar-hide flex gap-2 overflow-hidden px-[18px] sm:px-6" aria-label="Loading popular locations" aria-busy="true">
      {[0, 1, 2].map((item) => (
        <div key={item} className="h-[80px] w-[30vw] min-w-[110px] max-w-[120px] shrink-0 animate-pulse rounded-[12px] bg-muted sm:h-[110px] sm:w-[42vw] sm:max-w-[13rem] sm:rounded-2xl" />
      ))}
    </div>
  )
}

export default function MedianPopularLocations() {
  const { data, error, isLoading } = useSWR<LocationResponse>(
    "/api/properties?groupBy=city&limit=8",
    fetcher,
    { revalidateOnFocus: false },
  )

  const locations = data?.locations ?? []

  return (
    <section aria-labelledby="app-locations-heading" className="py-3 sm:py-3">
      <div className="mb-2 flex items-center justify-between gap-3 px-[18px] sm:px-6">
        <h2 id="app-locations-heading" className="border-l-4 border-primary pl-2 text-[18px] font-bold leading-tight tracking-[-0.035em] text-foreground sm:pl-3 sm:text-xl">
          Popular Locations
        </h2>
        <Link
          href="/properties"
          className="flex min-h-8 shrink-0 items-center gap-1 rounded-full px-2 text-[12px] font-bold text-primary transition-colors hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:min-h-10 sm:text-xs"
        >
          See All
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>

      {isLoading ? (
        <LocationSkeleton />
      ) : error ? (
        <p role="alert" className="mx-4 rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground sm:mx-6">
          Popular locations are temporarily unavailable.
        </p>
      ) : locations.length > 0 ? (
        <div className="scrollbar-hide flex snap-x snap-mandatory gap-2 overflow-x-auto overscroll-x-contain px-[18px] pb-1 sm:gap-3 sm:px-6">
          {locations.map((location) => {
            const params = new URLSearchParams({ city: location.city, sort: "newest" })
            if (location.state) params.set("state", location.state)

            return (
              <Link
                key={`${location.city}-${location.state}`}
                href={`/properties?${params.toString()}`}
                aria-label={`Explore ${location.count} ${location.count === 1 ? "listing" : "listings"} in ${location.city}${location.state ? `, ${location.state}` : ""}`}
                className="l2l-location-card group relative flex h-[80px] w-[30vw] min-w-[110px] max-w-[120px] shrink-0 snap-start flex-col justify-end overflow-hidden rounded-[12px] border border-white/60 bg-muted transition-shadow hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-[110px] sm:w-[42vw] sm:max-w-[13rem] sm:rounded-2xl"
              >
                {location.image ? (
                  <img src={location.image} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105" />
                ) : (
                  <span className="absolute inset-0 flex items-center justify-center bg-muted">
                    <MapIcon className="size-8 text-primary/40" aria-hidden="true" />
                  </span>
                )}
                <span className="absolute inset-0 bg-gradient-to-t from-foreground/90 via-foreground/25 to-transparent" aria-hidden="true" />
                <span className="relative z-10 flex min-w-0 flex-col gap-0.5 p-2.5 sm:p-3">
                  <span className="flex min-w-0 items-center gap-1 text-[12px] font-bold leading-tight text-card sm:text-sm">
                    <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{location.city}</span>
                  </span>
                  {location.state && <span className="hidden truncate pl-[18px] text-[11px] leading-tight text-card/85 sm:block">{location.state}</span>}
                  <span className="pl-[15px] text-[11px] font-medium leading-tight text-card/90 sm:pl-[18px] sm:text-[11px]">
                    {location.count.toLocaleString("en-IN")} {location.count === 1 ? "listing" : "listings"}
                  </span>
                </span>
              </Link>
            )
          })}
        </div>
      ) : (
        <div className="mx-4 rounded-xl border border-dashed border-border bg-card p-5 text-center sm:mx-6">
          <MapPin className="mx-auto size-7 text-primary/40" aria-hidden="true" />
          <p className="mt-2 text-sm font-semibold text-foreground">No locations available</p>
          <p className="mt-1 text-xs text-muted-foreground">Locations will appear as public listings are added.</p>
        </div>
      )}
    </section>
  )
}
