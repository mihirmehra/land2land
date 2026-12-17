"use client"

import useSWR from "swr"
import Link from "next/link"
import { ArrowRight, PanelsTopLeft, QrCode, FileDown, ContactRound, Share2 } from "lucide-react"
import { Button } from "@/components/ui/button"

type Plan = { code: string; name: string; showcaseCredits: number }
const fetcher = async (url: string) => { const response = await fetch(url, { cache: "no-store" }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "Could not load plan benefits"); return data as { plans: Plan[] } }

export function ShowcasePlans() {
  const { data } = useSWR<{ plans: Plan[] }>("/api/subscription/plans", fetcher)
  const includes = ["Dedicated property presentation page", "Unique shareable URL", "QR code", "Downloadable PDF brochure", "Property images and details", "Direct associate contact and enquiry options"]
  return <section className="border-y border-border bg-primary/[0.035] px-4 py-16 md:py-20" aria-labelledby="showcase-plans-heading">
    <div className="mx-auto max-w-6xl">
      <div className="mx-auto max-w-3xl text-center"><p className="text-sm font-semibold uppercase tracking-[0.14em] text-primary">For Land2Land associates</p><h2 id="showcase-plans-heading" className="mt-3 font-sans text-3xl font-semibold text-foreground text-balance md:text-4xl">Digital Property Showcases</h2><p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">Give each eligible property its own polished presentation page, built from the listing you already manage.</p></div>
      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_1.1fr]">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{(data?.plans || []).map((plan) => <div key={plan.code} className="rounded-xl border border-border bg-card p-4"><p className="text-sm text-muted-foreground">{plan.name}</p><p className="mt-1 font-sans text-3xl font-semibold text-primary">{plan.showcaseCredits}</p><p className="text-xs text-muted-foreground">showcase credits</p></div>)}{!data?.plans && ["Starter", "Growth", "Pro", "Business", "Premium", "Enterprise"].map((name, index) => <div key={name} className="rounded-xl border border-border bg-card p-4"><p className="text-sm text-muted-foreground">{name}</p><p className="mt-1 font-sans text-3xl font-semibold text-primary">{[1, 3, 5, 15, 30, 100][index]}</p><p className="text-xs text-muted-foreground">showcase credits</p></div>)}</div>
        <div className="rounded-2xl border border-border bg-card p-6 md:p-8"><h3 className="font-sans text-xl font-semibold">Each showcase includes</h3><ul className="mt-5 grid gap-3 sm:grid-cols-2">{includes.map((item, index) => { const Icon = [PanelsTopLeft, Share2, QrCode, FileDown, PanelsTopLeft, ContactRound][index]; return <li key={item} className="flex items-start gap-3 text-sm leading-relaxed"><Icon className="mt-0.5 size-4 shrink-0 text-primary" />{item}</li> })}</ul><div className="mt-6 rounded-xl bg-muted/50 p-4"><p className="text-sm font-semibold">Showcase vs. homepage promotion</p><p className="mt-1 text-sm leading-relaxed text-muted-foreground">A homepage promotion boost temporarily raises a listing&apos;s visibility on Land2Land. A Digital Property Showcase is a persistent, dedicated share page with a unique URL, QR code, brochure, and direct enquiry options. These are separate benefits and use separate entitlements.</p></div><Button asChild className="mt-6"><Link href="/associate/subscription">Explore associate plans <ArrowRight data-icon="inline-end" /></Link></Button></div>
      </div>
    </div>
  </section>
}
