import Image from "next/image"
import Link from "next/link"
import { ArrowLeft, ArrowRight, ExternalLink, Landmark, ShieldCheck } from "lucide-react"
import { STATE_LAND_PORTALS, type LandPolicyGuide } from "@/lib/land-guides"

export function GuideHero({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return (
    <header className="border-b border-border bg-card">
      <div className="mx-auto max-w-6xl px-4 py-12 md:px-6 md:py-16">
        <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
          <Landmark aria-hidden="true" size={15} /> {eyebrow}
        </p>
        <h1 className="max-w-3xl text-balance text-3xl font-bold tracking-tight text-foreground md:text-5xl">{title}</h1>
        <p className="mt-4 max-w-2xl text-pretty text-base leading-relaxed text-muted-foreground md:text-lg">{description}</p>
      </div>
    </header>
  )
}

export function Breadcrumbs({ items }: { items: Array<{ label: string; href?: string }> }) {
  return (
    <nav aria-label="Breadcrumb" className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-4 pt-6 text-sm text-muted-foreground md:px-6">
      {items.map((item, index) => (
        <span key={`${item.label}-${index}`} className="inline-flex items-center gap-2">
          {index > 0 && <span aria-hidden="true">/</span>}
          {item.href ? <Link href={item.href} className="rounded-sm hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">{item.label}</Link> : <span aria-current="page" className="font-medium text-foreground">{item.label}</span>}
        </span>
      ))}
    </nav>
  )
}

export function StateCard({ name, slug, image, count }: { name: string; slug: string; image: string; count: number }) {
  return (
    <Link href={`/guides/${slug}`} className="group overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition hover:-translate-y-1 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <span className="relative block aspect-[3/2] overflow-hidden bg-muted">
        <Image src={image} alt="" fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw" className="object-cover transition-transform duration-500 group-hover:scale-105" />
        <span className="absolute right-3 top-3 rounded-full bg-background/90 px-3 py-1 text-xs font-semibold text-foreground backdrop-blur-sm">{count} guides</span>
      </span>
      <span className="flex items-center justify-between gap-3 p-5">
        <span>
          <span className="block text-lg font-semibold text-foreground">{name}</span>
          <span className="mt-1 block text-sm text-muted-foreground">Land records, laws & due diligence</span>
        </span>
        <ArrowRight aria-hidden="true" className="size-5 shrink-0 text-primary transition-transform group-hover:translate-x-1" />
      </span>
    </Link>
  )
}

export function PolicyCard({ stateSlug, stateName, policy }: { stateSlug: string; stateName: string; policy: LandPolicyGuide }) {
  return (
    <Link href={`/guides/${stateSlug}/${policy.slug}`} className="group flex h-full flex-col rounded-2xl border border-border bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:p-6">
      <span className="mb-5 flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><ShieldCheck aria-hidden="true" size={21} /></span>
      <span className="text-lg font-semibold text-foreground">{policy.title}</span>
      <span className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{policy.summary}</span>
      <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-primary">Read {stateName} guide <ArrowRight aria-hidden="true" size={16} className="transition-transform group-hover:translate-x-1" /></span>
    </Link>
  )
}

export function OfficialPortalNote({ stateSlug, stateName }: { stateSlug: string; stateName: string }) {
  const portal = STATE_LAND_PORTALS[stateSlug]

  return (
    <aside className="rounded-2xl border border-border bg-muted/40 p-5 md:p-6">
      <h2 className="font-semibold text-foreground">Start with official records</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Use the {stateName} revenue or land-records department to verify parcel details and current procedures. Portal availability and terminology may vary by district.</p>
      {portal && <a href={portal.url} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">Open {portal.name}<ExternalLink aria-hidden="true" size={16} /></a>}
    </aside>
  )
}

export function BackToGuides({ href, label }: { href: string; label: string }) {
  return <Link href={href} className="inline-flex min-h-11 items-center gap-2 rounded-lg px-1 text-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><ArrowLeft aria-hidden="true" size={16} />{label}</Link>
}
