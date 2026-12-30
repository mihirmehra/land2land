"use client"

import Link from "next/link"
import { AlertCircle, Heart, Loader2, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import PropertyCard from "@/components/property/property-card"
import { useSavedProperties } from "@/hooks/use-favorites"
import type { LocalFavorite } from "@/lib/favorites-local"

type SavedListing = LocalFavorite & Record<string, any>

export default function SavedPropertiesView() {
  const { authenticated, loading, error, retry, properties, remove } = useSavedProperties()

  return (
    <section aria-labelledby="saved-properties-heading" className="space-y-6">
      <div className="space-y-1">
        <h1 id="saved-properties-heading" className="text-2xl font-bold text-foreground sm:text-3xl">
          Saved Properties
        </h1>
        {!loading && !error && (
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {properties.length} {properties.length === 1 ? "property" : "properties"} saved
          </p>
        )}
      </div>

      {!authenticated && !loading && properties.length > 0 && (
        <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="text-muted-foreground">These properties are saved on this device only. Log in to keep them on every device.</p>
          <Button asChild size="sm">
            <Link href="/auth/login">Log in to sync</Link>
          </Button>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground" role="status">
          <Loader2 className="size-5 animate-spin" aria-hidden="true" />
          <span>Loading saved properties...</span>
        </div>
      ) : error ? (
        <div className="flex flex-col items-center gap-3 py-16 text-center" role="alert">
          <AlertCircle className="size-10 text-destructive" aria-hidden="true" />
          <p className="text-muted-foreground">We could not load your saved properties.</p>
          <Button variant="outline" onClick={() => retry()}>
            Try again
          </Button>
        </div>
      ) : properties.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-border bg-card py-16 text-center">
          <Heart className="size-10 text-muted-foreground/40" aria-hidden="true" />
          <p className="text-muted-foreground">No saved properties yet. Tap the heart on a listing to save it.</p>
          <Button asChild>
            <Link href="/properties">Search properties</Link>
          </Button>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(properties as SavedListing[]).map((property) => (
            <li key={property._id} className="relative">
              <PropertyCard
                property={{
                  _id: property._id,
                  slug: property.slug ?? undefined,
                  property_name: property.property_name || "Property",
                  property_type: property.property_type,
                  main_thumbnail: property.main_thumbnail || property.images?.[0] || "",
                  lowest_price: property.lowest_price || 0,
                  max_price: property.max_price,
                  price_range: property.price_range,
                  bedrooms: property.bedrooms || 0,
                  bathrooms: property.bathrooms || 0,
                  area_sqft: property.area_sqft || 0,
                  address: property.address || property.neighborhood || "",
                  city: property.city || "",
                  state: property.state || "",
                  is_featured: property.is_featured,
                }}
              />
              <button
                type="button"
                onClick={() => remove(property)}
                aria-label={`Remove ${property.property_name || "property"} from saved properties`}
                className="absolute right-3 top-3 flex size-9 items-center justify-center rounded-full border border-border bg-background/95 text-foreground shadow-sm transition-colors hover:bg-destructive hover:text-destructive-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
