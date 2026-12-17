import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowDownToLine, ArrowUpRight, BadgeCheck, MapPin, Phone, Ruler, Share2 } from "lucide-react"
import { getDatabase } from "@/lib/mongodb"
import { getPublicShowcase } from "@/lib/digital-showcases"
import { EnquiryForm } from "@/components/property/enquiry-form"
import { formatPriceToIndian } from "@/lib/utils"

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const db = await getDatabase()
  const data = await getPublicShowcase(db, slug)
  if (!data) return { title: "Property showcase | Land2Land", robots: { index: false, follow: false } }
  const title = data.showcase.title_override || data.listing.property_name
  const description = data.showcase.description_override || data.listing.meta_description || `${data.listing.property_name} — Digital Property Showcase on Land2Land.`
  const canonical = `https://land2land.com/showcase/${data.showcase.slug}`
  const image = data.listing.main_thumbnail || data.listing.main_banner
  return { title: `${title} | Land2Land`, description, alternates: { canonical }, openGraph: { type: "website", title: `${title} | Land2Land`, description, url: canonical, ...(image ? { images: [{ url: image, alt: title }] } : {}) }, twitter: { card: "summary_large_image", title: `${title} | Land2Land`, description, ...(image ? { images: [image] } : {}) }, robots: { index: true, follow: true } }
}

export default async function ShowcasePage({ params }: Props) {
  const { slug } = await params
  const db = await getDatabase()
  const data = await getPublicShowcase(db, slug)
  if (!data) notFound()

  const { listing, associate, showcase } = data
  const brandName = typeof data.settings?.brand_name === "string" && data.settings.brand_name.trim() ? data.settings.brand_name.trim() : "Land2Land"
  const gallery = [listing.main_thumbnail, listing.main_banner, ...(Array.isArray(listing.multiple_images) ? listing.multiple_images : [])].filter((image, index, all): image is string => typeof image === "string" && image.length > 0 && all.indexOf(image) === index).slice(0, 6)
  const location = [listing.neighborhood, listing.city, listing.state].filter(Boolean).join(", ")
  const area = [listing.area_value, listing.area_unit].filter(Boolean).join(" ")
  const associateName = associate?.display_name || associate?.name || associate?.username || "Land2Land Associate"
  const phone = typeof associate?.phone_number === "string" ? associate.phone_number : ""
  const whatsapp = phone ? `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(`Hi, I'm interested in ${listing.property_name}.`)}` : null
  const mapQuery = Number.isFinite(Number(listing.latitude)) && Number.isFinite(Number(listing.longitude)) && listing.latitude !== 0 && listing.longitude !== 0
    ? `${listing.latitude},${listing.longitude}`
    : [listing.address, location].filter(Boolean).join(", ")
  const mapHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`
  const price = listing.lowest_price ? formatPriceToIndian(listing.lowest_price) : "Price on request"
  const highlights = Array.isArray(listing.project_highlights) ? listing.project_highlights.filter((item: unknown) => typeof item === "string") : []

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 md:px-8">
          <Link href="/" className="font-sans text-lg font-bold tracking-tight text-primary">{brandName}</Link>
          <a className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary" href={`/api/showcase/${slug}/brochure`}><ArrowDownToLine className="size-4" />Download brochure</a>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-4 pb-14 pt-6 md:px-8 md:pb-20 md:pt-10">
        <div className="relative overflow-hidden rounded-2xl bg-muted">
          {gallery[0] ? <Image src={gallery[0]} alt={listing.property_name || "Property listing"} width={1600} height={900} priority className="h-[340px] w-full object-cover md:h-[560px]" unoptimized /> : <div className="flex h-[340px] items-center justify-center text-muted-foreground md:h-[560px]">Property image unavailable</div>}
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent p-5 text-white md:p-10">
            <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium backdrop-blur">{String(listing.property_type || "Land").replaceAll("_", " ")}{listing.review_status === "approved" && <><span aria-hidden="true">·</span><BadgeCheck className="size-4" />Verified listing</>}</p>
            <h1 className="max-w-3xl font-sans text-3xl font-semibold leading-tight text-balance md:text-5xl">{showcase.title_override || listing.property_name}</h1>
            <p className="mt-3 flex items-center gap-2 text-sm text-white/85 md:text-base"><MapPin className="size-4" />{location}</p>
          </div>
        </div>

        <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
          <article className="flex flex-col gap-9">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
              <div><p className="text-sm text-muted-foreground">Asking price</p><p className="mt-1 font-sans text-3xl font-semibold text-primary">{price}</p></div>
              <div className="flex flex-wrap gap-2"><a href={`/api/showcase/${slug}/qr`} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border px-3 text-sm hover:border-primary"><Share2 className="size-4" />QR code</a><a href={`/api/showcase/${slug}/brochure`} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-primary px-3 text-sm text-primary-foreground hover:opacity-90"><ArrowDownToLine className="size-4" />PDF brochure</a></div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-border bg-card p-5"><div className="flex items-center gap-2 text-sm text-muted-foreground"><Ruler className="size-4 text-primary" />Land area</div><p className="mt-2 text-lg font-semibold">{area || "Not provided"}</p></div>
              <div className="rounded-xl border border-border bg-card p-5"><div className="flex items-center gap-2 text-sm text-muted-foreground"><MapPin className="size-4 text-primary" />Location</div><p className="mt-2 text-lg font-semibold">{location || "Not provided"}</p><a className="mt-2 inline-flex items-center gap-1 text-sm text-primary hover:underline" href={mapHref} target="_blank" rel="noreferrer">Open map <ArrowUpRight className="size-3" /></a></div>
            </div>
            {gallery.length > 1 && <section aria-labelledby="gallery-heading"><h2 id="gallery-heading" className="mb-4 font-sans text-xl font-semibold">Property gallery</h2><div className="grid grid-cols-2 gap-3 md:grid-cols-3">{gallery.slice(1).map((image, index) => <Image key={`${image}-${index}`} src={image} alt={`${listing.property_name} property view ${index + 2}`} width={600} height={420} className="h-44 w-full rounded-xl object-cover md:h-52" unoptimized />)}</div></section>}
            <section aria-labelledby="about-heading"><h2 id="about-heading" className="mb-3 font-sans text-xl font-semibold">About this property</h2><p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground md:text-base">{showcase.description_override || listing.about_project || listing.meta_description || "No additional description has been provided for this listing."}</p></section>
            {highlights.length > 0 && <section aria-labelledby="highlights-heading"><h2 id="highlights-heading" className="mb-3 font-sans text-xl font-semibold">Property highlights</h2><ul className="grid gap-3 sm:grid-cols-2">{highlights.map((item: string) => <li key={item} className="rounded-lg border border-border bg-card px-4 py-3 text-sm">{item}</li>)}</ul></section>}
            <section aria-labelledby="details-heading"><h2 id="details-heading" className="mb-3 font-sans text-xl font-semibold">Available details</h2><dl className="grid gap-3 sm:grid-cols-2">{[["Property type", listing.property_type], ["Zoning", listing.zoning], ["Ownership", listing.ownership_type], ["Road access", listing.road_access === true ? "Available" : listing.road_access === false ? "Not available" : "Not provided"], ["Water", listing.water_available === true ? "Available" : listing.water_available === false ? "Not available" : "Not provided"], ["Electricity", listing.electricity_available === true ? "Available" : listing.electricity_available === false ? "Not available" : "Not provided"], ["Facing", listing.facing], ["Postal code", listing.postal_code]].filter(([, value]) => value !== undefined && value !== null && value !== "").map(([label, value]) => <div key={String(label)} className="flex justify-between gap-4 border-b border-border py-2 text-sm"><dt className="text-muted-foreground">{label}</dt><dd className="text-right font-medium capitalize">{String(value).replaceAll("_", " ")}</dd></div>)}</dl></section>
            <section className="rounded-2xl bg-primary/5 p-6 md:p-8"><h2 className="font-sans text-xl font-semibold">Presented by {associateName}</h2><div className="mt-4 flex flex-wrap gap-3">{phone && <a className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm text-primary-foreground" href={`tel:${phone}`}><Phone className="size-4" />Call associate</a>}{whatsapp && <a className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-primary/30 bg-background px-4 text-sm text-primary" href={whatsapp} target="_blank" rel="noreferrer">WhatsApp</a>}</div></section>
          </article>
          <aside className="flex flex-col gap-4 lg:sticky lg:top-6 lg:self-start">
            <div className="rounded-2xl border border-border bg-card p-5 shadow-sm"><div className="flex items-center gap-3">{associate?.profile_picture ? <Image src={associate.profile_picture} alt={`${associateName} profile`} width={52} height={52} className="size-13 rounded-full object-cover" unoptimized /> : <div aria-hidden="true" className="flex size-13 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary">{associateName.slice(0, 1).toUpperCase()}</div>}<div><p className="font-semibold">{associateName}</p><p className="text-xs text-muted-foreground">Land2Land associate</p></div></div>{phone && <a href={`tel:${phone}`} className="mt-5 block text-sm text-primary">{phone}</a>}</div>
            <div className="overflow-hidden rounded-2xl border border-border bg-card"><div className="p-5"><h2 className="font-sans text-lg font-semibold">Interested in this land?</h2><p className="mt-1 text-sm leading-relaxed text-muted-foreground">Send an enquiry and the Land2Land team will get back to you.</p></div><EnquiryForm propertyId={listing._id.toString()} propertyName={listing.property_name} propertySlug={listing.slug} /></div>
            <a href={`/api/showcase/${slug}/qr`} className="flex items-center gap-3 rounded-xl border border-border p-4 text-sm hover:border-primary"><Image src={showcase.qr_code_data_url} alt="QR code linking to this property showcase" width={56} height={56} unoptimized /><span>Scan or download this showcase QR</span><ArrowDownToLine className="ml-auto size-4 text-primary" /></a>
          </aside>
        </div>
      </section>
    </main>
  )
}
