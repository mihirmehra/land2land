import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowDownToLine, ArrowUpRight, BadgeCheck, Compass, MapPin, QrCode, Ruler, ShieldCheck, Tag } from "lucide-react"
import { getDatabase } from "@/lib/mongodb"
import { getPublicShowcase } from "@/lib/digital-showcases"
import { formatPriceToIndian } from "@/lib/utils"
import { ShowcaseGallery } from "@/components/showcase/showcase-gallery"
import { ShowcaseMotion } from "@/components/showcase/showcase-motion"
import { MobileEnquiryBar, ShareButton, ShowcaseEnquiryPanel } from "@/components/showcase/showcase-enquiry"

type Props = { params: Promise<{ slug: string }> }

const humanize = (value: unknown) => String(value ?? "").replaceAll("_", " ")

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const db = await getDatabase()
  const data = await getPublicShowcase(db, slug)
  if (!data) return { title: "Property showcase | Land2Land", robots: { index: false, follow: false } }
  const title = data.showcase.title_override || data.listing.property_name
  const description = data.showcase.description_override || data.listing.meta_description || `${data.listing.property_name} - Digital Property Showcase on Land2Land.`
  const canonical = `https://land2land.com/showcase/${data.showcase.slug}`
  const image = data.listing.main_thumbnail || data.listing.main_banner
  return {
    title: `${title} | Land2Land`,
    description,
    alternates: { canonical },
    openGraph: { type: "website", title: `${title} | Land2Land`, description, url: canonical, ...(image ? { images: [{ url: image, alt: title }] } : {}) },
    twitter: { card: "summary_large_image", title: `${title} | Land2Land`, description, ...(image ? { images: [image] } : {}) },
    robots: { index: true, follow: true },
  }
}

export default async function ShowcasePage({ params }: Props) {
  const { slug } = await params
  const db = await getDatabase()
  const data = await getPublicShowcase(db, slug)
  if (!data) notFound()

  const { listing, associate, showcase } = data
  const title: string = showcase.title_override || listing.property_name || "Land listing"
  const brandName = typeof data.settings?.brand_name === "string" && data.settings.brand_name.trim() ? data.settings.brand_name.trim() : "Land2Land"
  const gallery = [listing.main_thumbnail, listing.main_banner, ...(Array.isArray(listing.multiple_images) ? listing.multiple_images : [])]
    .filter((image, index, all): image is string => typeof image === "string" && image.length > 0 && all.indexOf(image) === index)
    .slice(0, 12)
  const location = [listing.neighborhood, listing.city, listing.state].filter(Boolean).join(", ")
  const area = [listing.area_value, listing.area_unit].filter(Boolean).join(" ")
  const associateName = associate?.display_name || associate?.name || associate?.username || "Land2Land Associate"
  const hasCoordinates = Number.isFinite(Number(listing.latitude)) && Number.isFinite(Number(listing.longitude)) && listing.latitude !== 0 && listing.longitude !== 0
  const mapQuery = hasCoordinates ? `${listing.latitude},${listing.longitude}` : [listing.address, location].filter(Boolean).join(", ")
  const mapHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`
  const price = listing.lowest_price ? formatPriceToIndian(listing.lowest_price) : "Price on request"
  const verified = listing.review_status === "approved"
  const highlights: string[] = Array.isArray(listing.project_highlights) ? listing.project_highlights.filter((item: unknown): item is string => typeof item === "string" && item.length > 0) : []
  const description: string = showcase.description_override || listing.about_project || listing.meta_description || ""

  const facts = [
    { icon: Tag, label: "Asking price", value: price },
    { icon: Ruler, label: "Land area", value: area || "Not provided" },
    { icon: Compass, label: "Property type", value: humanize(listing.property_type) || "Land" },
    { icon: MapPin, label: "Location", value: location || "Not provided" },
  ]

  const availability = (value: unknown) => (value === true ? "Available" : value === false ? "Not available" : "")
  const details = [
    ["Zoning", listing.zoning],
    ["Ownership", listing.ownership_type],
    ["Facing", listing.facing],
    ["Road access", availability(listing.road_access)],
    ["Water", availability(listing.water_available)],
    ["Electricity", availability(listing.electricity_available)],
    ["Postal code", listing.postal_code],
  ].filter(([, value]) => value !== undefined && value !== null && value !== "")

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "RealEstateListing",
    name: title,
    url: `https://land2land.com/showcase/${showcase.slug}`,
    description: description || undefined,
    image: gallery.slice(0, 4),
    ...(listing.lowest_price ? { offers: { "@type": "Offer", price: Number(listing.lowest_price), priceCurrency: "INR" } } : {}),
    ...(location ? { contentLocation: { "@type": "Place", name: location } } : {}),
  }

  return (
    <main className="pb-24 lg:pb-0">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <ShowcaseMotion>
        <header className="border-b border-border bg-background">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 md:px-8">
            <Link href="/" className="showcase-heading text-xl font-bold text-primary">
              {brandName}
            </Link>
            <div className="flex items-center gap-2">
              <ShareButton title={title} />
              <a
                href={`/api/showcase/${slug}/brochure`}
                className="inline-flex h-10 items-center gap-2 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground transition hover:opacity-90"
              >
                <ArrowDownToLine className="size-4" aria-hidden="true" />
                <span className="hidden sm:inline">Download brochure</span>
                <span className="sm:hidden">Brochure</span>
              </a>
            </div>
          </div>
        </header>

        <div className="mx-auto max-w-7xl px-4 pt-5 md:px-8 md:pt-8">
          <ShowcaseGallery images={gallery} title={title}>
            <div data-hero>
              <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold capitalize backdrop-blur">
                {humanize(listing.property_type) || "Land"}
                {verified && (
                  <>
                    <span aria-hidden="true">/</span>
                    <BadgeCheck className="size-4" aria-hidden="true" />
                    Verified listing
                  </>
                )}
              </p>
              <h1 className="showcase-heading max-w-3xl text-3xl font-semibold leading-tight text-balance md:text-5xl">{title}</h1>
              {location && (
                <p className="mt-3 flex items-center gap-2 text-sm text-white/90 md:text-base">
                  <MapPin className="size-4" aria-hidden="true" />
                  {location}
                </p>
              )}
            </div>
          </ShowcaseGallery>

          <dl data-reveal className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-border bg-border lg:grid-cols-4">
            {facts.map(({ icon: Icon, label, value }) => (
              <div key={label} className="flex flex-col gap-1 bg-card p-4 md:p-5">
                <dt className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <Icon className="size-4 text-primary" aria-hidden="true" />
                  {label}
                </dt>
                <dd className="showcase-heading text-lg font-semibold capitalize leading-snug text-balance md:text-xl">{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-10 md:px-8 md:py-14 lg:grid-cols-[minmax(0,1fr)_380px]">
          <article className="flex flex-col gap-12">
            <section data-reveal aria-labelledby="about-heading">
              <h2 id="about-heading" className="showcase-heading mb-4 text-2xl font-semibold md:text-3xl">
                About this property
              </h2>
              <p className="whitespace-pre-line text-base leading-relaxed text-muted-foreground text-pretty">
                {description || "No additional description has been provided for this listing."}
              </p>
            </section>

            {highlights.length > 0 && (
              <section data-reveal aria-labelledby="highlights-heading">
                <h2 id="highlights-heading" className="showcase-heading mb-4 text-2xl font-semibold md:text-3xl">
                  Highlights
                </h2>
                <ul className="grid gap-3 sm:grid-cols-2">
                  {highlights.map((item) => (
                    <li key={item} className="flex items-start gap-3 rounded-xl border border-border bg-card p-4 text-sm leading-relaxed">
                      <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                      {item}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {details.length > 0 && (
              <section data-reveal aria-labelledby="details-heading">
                <h2 id="details-heading" className="showcase-heading mb-4 text-2xl font-semibold md:text-3xl">
                  Property details
                </h2>
                <dl className="grid gap-x-8 sm:grid-cols-2">
                  {details.map(([label, value]) => (
                    <div key={String(label)} className="flex justify-between gap-4 border-b border-border py-3 text-sm">
                      <dt className="text-muted-foreground">{label}</dt>
                      <dd className="text-right font-semibold capitalize">{humanize(value)}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            <section data-reveal aria-labelledby="location-heading" className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-6">
              <h2 id="location-heading" className="showcase-heading text-2xl font-semibold">
                Location
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">{[listing.address, location, listing.postal_code].filter(Boolean).join(", ") || "Location shared on enquiry."}</p>
              <a
                href={mapHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex w-fit items-center gap-2 rounded-md border border-primary/30 px-4 py-2 text-sm font-semibold text-primary transition hover:bg-primary hover:text-primary-foreground"
              >
                Open in Google Maps
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </a>
            </section>

            <section data-reveal aria-label="Presented by" className="flex flex-wrap items-center gap-4 rounded-2xl bg-primary p-6 text-primary-foreground md:p-8">
              {associate?.profile_picture ? (
                <Image src={associate.profile_picture || "/placeholder.svg"} alt={`${associateName} profile photo`} width={64} height={64} className="size-16 rounded-full object-cover" unoptimized />
              ) : (
                <div aria-hidden="true" className="flex size-16 items-center justify-center rounded-full bg-primary-foreground/15 text-xl font-semibold">
                  {associateName.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-xs uppercase tracking-wide text-primary-foreground/70">Presented by</p>
                <p className="showcase-heading text-xl font-semibold">{associateName}</p>
                <p className="mt-1 text-sm text-primary-foreground/80">Verified {brandName} associate. Send an enquiry and the team will connect you.</p>
              </div>
            </section>
          </article>

          <aside className="flex flex-col gap-4 lg:sticky lg:top-6 lg:self-start">
            <ShowcaseEnquiryPanel showcaseSlug={slug} propertyName={title} />
            <a href={`/api/showcase/${slug}/qr`} className="flex items-center gap-3 rounded-xl border border-border bg-card p-4 text-sm transition hover:border-primary">
              {showcase.qr_code_data_url ? (
                <Image src={showcase.qr_code_data_url || "/placeholder.svg"} alt="QR code linking to this property showcase" width={56} height={56} unoptimized />
              ) : (
                <QrCode className="size-10 text-primary" aria-hidden="true" />
              )}
              <span className="leading-snug">Download this showcase QR code</span>
              <ArrowDownToLine className="ml-auto size-4 text-primary" aria-hidden="true" />
            </a>
          </aside>
        </div>

        <footer className="border-t border-border py-8 text-center text-xs text-muted-foreground">
          <p>
            Listing presented on{" "}
            <Link href="/" className="font-semibold text-primary hover:underline">
              {brandName}
            </Link>
            . Details are shared by the property owner and verified where marked.
          </p>
        </footer>
      </ShowcaseMotion>
      <MobileEnquiryBar price={price} />
    </main>
  )
}
