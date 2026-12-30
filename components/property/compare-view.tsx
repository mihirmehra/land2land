"use client"

import { Suspense, useEffect } from "react"
import Image from "next/image"
import Link from "next/link"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import useSWR from "swr"
import { AlertCircle, Check, GitCompareArrows, Loader2, Share2, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { useCompare } from "@/hooks/use-compare"
import {
  buildCompareUrl,
  MAX_COMPARE,
  NOT_AVAILABLE,
  parseCompareIds,
  type CompareRow,
  type ComparableProperty,
} from "@/lib/property-compare"

interface CompareResponse {
  properties: ComparableProperty[]
  rows: CompareRow[]
  unavailable?: number
}

async function fetchCompare(url: string): Promise<CompareResponse> {
  const response = await fetch(url)
  if (!response.ok) throw new Error("Failed to load comparison")
  return response.json()
}

function CompareContent() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const { ids: stored, clear, remove } = useCompare()

  const urlIds = parseCompareIds(searchParams.get("ids"))
  const ids = urlIds.length > 0 ? urlIds : stored
  const key = ids.length > 0 ? `/api/properties/compare?ids=${ids.join(",")}` : null

  const { data, error, isLoading, mutate } = useSWR(key, fetchCompare, { revalidateOnFocus: false })

  // A selection made on the listing pages becomes the shareable URL.
  useEffect(() => {
    if (urlIds.length === 0 && stored.length > 0) router.replace(buildCompareUrl(stored), { scroll: false })
  }, [urlIds.length, stored, router])

  function removeProperty(id: string) {
    const remaining = ids.filter((existing) => existing !== id)
    remove(id)
    router.replace(remaining.length > 0 ? buildCompareUrl(remaining) : pathname, { scroll: false })
  }

  async function share() {
    const url = buildCompareUrl(ids, window.location.origin)
    try {
      if (navigator.share) {
        await navigator.share({ title: "Land2Land comparison", url })
      } else {
        await navigator.clipboard.writeText(url)
        toast.success("Comparison link copied")
      }
    } catch {
      // The user dismissed the share sheet.
    }
  }

  function clearAll() {
    clear()
    router.replace(pathname, { scroll: false })
  }

  const properties = data?.properties ?? []

  return (
    <section aria-labelledby="compare-heading" className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 id="compare-heading" className="text-balance text-2xl font-bold text-foreground sm:text-3xl">
            Compare properties
          </h1>
          <p className="text-sm text-muted-foreground">Compare up to {MAX_COMPARE} listings. Missing details show as {NOT_AVAILABLE}.</p>
        </div>
        {ids.length > 0 && (
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={share}>
              <Share2 className="mr-2 h-4 w-4" aria-hidden="true" />
              Share
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={clearAll}>
              Clear comparison
            </Button>
          </div>
        )}
      </div>

      {ids.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-border bg-card py-16 text-center">
          <GitCompareArrows className="h-10 w-10 text-muted-foreground/40" aria-hidden="true" />
          <p className="text-muted-foreground">Use the compare button on a listing to add it here.</p>
          <Button asChild>
            <Link href="/properties">Browse properties</Link>
          </Button>
        </div>
      ) : isLoading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground" role="status">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
          <span>Loading comparison...</span>
        </div>
      ) : error ? (
        <div className="flex flex-col items-center gap-3 py-16 text-center" role="alert">
          <AlertCircle className="h-10 w-10 text-destructive" aria-hidden="true" />
          <p className="text-muted-foreground">We could not load the comparison.</p>
          <Button variant="outline" onClick={() => mutate()}>
            Try again
          </Button>
        </div>
      ) : properties.length === 0 ? (
        <div className="rounded-lg border border-border bg-card py-12 text-center text-muted-foreground" role="status">
          These listings are no longer available.
        </div>
      ) : (
        <>
          {(data?.unavailable ?? 0) > 0 && (
            <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm text-muted-foreground" role="status">
              {data?.unavailable} selected {data?.unavailable === 1 ? "listing is" : "listings are"} no longer available and was left out.
            </p>
          )}
          <div className="overflow-x-auto rounded-lg border border-border bg-card">
            <table className="w-full min-w-[640px] table-fixed border-collapse text-sm">
              <caption className="sr-only">Side by side comparison of selected properties</caption>
              <thead>
                <tr>
                  <th scope="col" className="w-36 border-b border-border bg-muted p-3 text-left font-medium text-muted-foreground">
                    Property
                  </th>
                  {properties.map((property) => (
                    <th key={property.id} scope="col" className="border-b border-l border-border p-3 text-left align-top">
                      <div className="relative mb-2 aspect-[4/3] overflow-hidden rounded bg-muted">
                        <Image
                          src={property.image || "/placeholder.svg"}
                          alt={property.name}
                          fill
                          sizes="(max-width: 768px) 50vw, 25vw"
                          className="object-cover"
                        />
                      </div>
                      <div className="flex items-start justify-between gap-2">
                        <Link href={`/properties/${property.slug}`} className="line-clamp-2 font-semibold text-foreground hover:text-primary">
                          {property.name}
                        </Link>
                        <button
                          type="button"
                          onClick={() => removeProperty(property.id)}
                          aria-label={`Remove ${property.name} from comparison`}
                          className="shrink-0 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(data?.rows ?? []).map((row) => (
                  <tr key={row.key}>
                    <th scope="row" className="border-b border-border bg-muted p-3 text-left font-medium text-muted-foreground">
                      {row.label}
                    </th>
                    {row.values.map((value, index) => (
                      <td
                        key={`${row.key}-${properties[index]?.id ?? index}`}
                        className={
                          value === NOT_AVAILABLE
                            ? "border-b border-l border-border p-3 text-muted-foreground"
                            : "border-b border-l border-border p-3 text-foreground"
                        }
                      >
                        {value === "Yes" ? (
                          <span className="inline-flex items-center gap-1">
                            <Check className="h-4 w-4 text-primary" aria-hidden="true" />
                            Yes
                          </span>
                        ) : (
                          value
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  )
}

export default function CompareView() {
  return (
    <Suspense fallback={<div className="py-16 text-center text-muted-foreground" role="status">Loading comparison...</div>}>
      <CompareContent />
    </Suspense>
  )
}
