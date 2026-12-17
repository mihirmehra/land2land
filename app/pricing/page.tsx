import type { Metadata } from "next"
import Script from "next/script"
import Link from "next/link"
import { Handshake, Sparkles, Check, ShieldCheck, ArrowRight, Phone, MapPin, TrendingUp, FileText, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { generateWebPageSchema } from "@/lib/schema-markup-generator"
import { ShowcasePlans } from "@/components/pricing/showcase-plans"

export const metadata: Metadata = {
  title: "Pricing & Fees | Land2Land's Transparent Brokerage Model",
  description:
    "See exactly what Land2Land charges — a straightforward 2% seller + 2% buyer brokerage on successful deal closure, and optional premium listing plans starting from ₹999. No hidden fees.",
  alternates: {
    canonical: "https://land2land.com/pricing",
  },
  openGraph: {
    title: "Pricing & Fees | Land2Land's Transparent Brokerage Model",
    description:
      "A straightforward 2% seller + 2% buyer brokerage on successful deal closure, and optional premium listing plans starting from ₹999.",
    url: "https://land2land.com/pricing",
  },
}

export default function PricingPage() {
  const pageSchema = generateWebPageSchema({
    title: "Pricing & Fees | Land2Land's Transparent Brokerage Model",
    description:
      "A straightforward 2% seller + 2% buyer brokerage on successful deal closure, and optional premium listing plans starting from ₹999.",
    url: "https://land2land.com/pricing",
    breadcrumbs: [
      { name: "Home", url: "/" },
      { name: "Pricing & Fees", url: "/pricing" },
    ],
  })

  return (
    <>
      {Array.isArray(pageSchema) &&
        pageSchema.map((schema, index) => (
          <Script
            key={`pricing-schema-${index}`}
            id={`pricing-schema-${index}`}
            type="application/ld+json"
            strategy="beforeInteractive"
            dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
          />
        ))}

      <main className="min-h-screen bg-background">
        {/* Hero */}
        <section className="relative w-full py-16 md:py-24 px-4 bg-gradient-to-br from-primary/10 via-primary/5 to-background overflow-hidden">
          <div className="absolute inset-0 bg-[url('/grid-pattern.svg')] opacity-5" />
          <div className="max-w-5xl mx-auto relative z-10 text-center space-y-4">
            <p className="text-primary font-semibold text-sm tracking-wider uppercase">Pricing &amp; Fees</p>
            <h1 className="text-3xl md:text-5xl font-bold text-foreground text-balance">
              Transparent, No Hidden Fees
            </h1>
            <p className="text-muted-foreground text-base md:text-lg max-w-2xl mx-auto leading-relaxed">
              We publish our brokerage model openly — you always know what you&apos;re paying and when. Fees are
              only charged when a deal actually closes.
            </p>
          </div>
        </section>

        {/* Seller listing plans */}
        <section className="w-full py-16 md:py-20 px-4 bg-muted/30 border-t border-border">
          <div className="max-w-5xl mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-10 space-y-2">
              <h2 className="text-2xl md:text-3xl font-bold text-foreground text-balance">
                Listing Plans for Sellers
              </h2>
              <p className="text-muted-foreground leading-relaxed">
                Publish your land for free, or choose a premium plan for faster verification and greater visibility.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 max-w-3xl mx-auto">
              {/* Standard listing */}
              <div className="bg-card border border-border rounded-2xl p-6">
                <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                  Standard Listing
                </p>
                <p className="text-3xl font-bold text-foreground mb-4">Free</p>
                <ul className="space-y-2.5">
                  {[
                    "List your land on Land2Land.com",
                    "Standard verification process",
                    "Visible to all buyers on the platform",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2 text-sm text-foreground/90">
                      <Check className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Premium listing */}
              <div className="bg-card border-2 border-primary/30 rounded-2xl p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm font-semibold text-primary uppercase tracking-wide flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5" />
                    Premium &amp; Subscription Plans
                  </p>
                  <span className="rounded-full bg-primary px-3 py-1 text-xs font-semibold uppercase tracking-wide text-primary-foreground">Premium</span>
                </div>
                <p className="text-3xl font-bold text-foreground mb-1">
                  Starting ₹999<span className="text-base font-medium text-muted-foreground">+</span>
                </p>
                <p className="text-xs text-muted-foreground mb-4">Choose the plan that fits your needs</p>
                <ul className="space-y-2.5">
                  {[
                    "Priority verification & listing service",
                    "Premium placement for greater visibility",
                    "Plans available for multiple / bulk listings",
                    "Flexible options for personal or business sellers",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2 text-sm text-foreground/90">
                      <Check className="h-4 w-4 text-primary mt-0.5 flex-shrink-0" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <p className="text-xs text-muted-foreground text-center mt-6">
              Compare the subscription prices and listing limits in the plan cards below.
            </p>
          </div>
        </section>

        <section className="border-y border-border bg-background px-4 py-16 md:py-20" aria-labelledby="associate-plans-heading">
          <div className="mx-auto max-w-6xl">
            <div className="mx-auto mb-10 max-w-2xl space-y-3 text-center">
              <p className="text-sm font-semibold uppercase tracking-wider text-primary">Associate subscriptions</p>
              <h2 id="associate-plans-heading" className="text-balance text-2xl font-bold text-foreground md:text-3xl">
                All Listing Plans
              </h2>
              <p className="leading-relaxed text-muted-foreground">
                Compare pricing, plan validity, and listing quotas before choosing the right subscription.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[
                { name: "Starter", price: "₹999", validity: "1 month", quota: "3 listings" },
                { name: "Growth", price: "₹2,999", validity: "3 months", quota: "10 listings" },
                { name: "Pro", price: "₹5,499", validity: "3 months", quota: "20 listings" },
                { name: "Business", price: "₹12,499", validity: "6 months", quota: "50 listings" },
                { name: "Premium", price: "₹22,499", validity: "12 months", quota: "100 listings" },
                { name: "Enterprise", price: "₹49,999", validity: "12 months", quota: "Unlimited listings" },
              ].map((plan) => (
                <article key={plan.name} className="flex flex-col rounded-2xl border border-border bg-card p-6 shadow-sm">
                  <h3 className="text-lg font-semibold text-foreground">{plan.name}</h3>
                  <p className="mt-3 text-3xl font-bold text-primary">{plan.price}</p>
                  <dl className="mt-5 grid gap-3 border-t border-border pt-4 text-sm">
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-muted-foreground">Validity</dt>
                      <dd className="font-medium text-foreground">{plan.validity}</dd>
                    </div>
                    <div className="flex items-center justify-between gap-4">
                      <dt className="text-muted-foreground">Listing quota</dt>
                      <dd className="text-right font-medium text-foreground">{plan.quota}</dd>
                    </div>
                  </dl>
                </article>
              ))}
            </div>
          </div>
        </section>

        <ShowcasePlans />

        {/* How we help you price land fairly */}
        <section className="w-full py-16 md:py-20 px-4 border-t border-border">
          <div className="max-w-5xl mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-10 space-y-2">
              <p className="text-primary font-semibold text-sm tracking-wider uppercase">Fair Valuation</p>
              <h2 className="text-2xl md:text-3xl font-bold text-foreground text-balance">
                How We Help You Price Land Fairly
              </h2>
              <p className="text-muted-foreground leading-relaxed">
                Land pricing in India is often opaque, leaving buyers and sellers guessing. Our associates weigh
                four reference points before recommending a price for any listing.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {[
                {
                  icon: FileText,
                  title: "Government Circle Rate",
                  desc: "The official minimum registration value set by the local Tehsil/Revenue Department for that area.",
                },
                {
                  icon: Handshake,
                  title: "Seller's Ask",
                  desc: "What the seller wants for their land, based on their own expectations and urgency to sell.",
                },
                {
                  icon: TrendingUp,
                  title: "Land2Land Range",
                  desc: "Our associate network's ground assessment, factoring in road access, water source, and connectivity.",
                },
                {
                  icon: MapPin,
                  title: "Nearby Sale Prices",
                  desc: "Recent comparable deals in the same village or tehsil, gathered by our local associates.",
                },
              ].map((item) => (
                <div key={item.title} className="bg-card border border-border rounded-2xl p-5">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center mb-3">
                    <item.icon className="h-5 w-5 text-primary" />
                  </div>
                  <p className="text-sm font-semibold text-foreground mb-1.5">{item.title}</p>
                  <p className="text-xs text-muted-foreground leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>

            <div className="mt-6 flex items-start gap-3 bg-muted/50 border border-border rounded-xl p-4 max-w-3xl mx-auto">
              <Users className="h-5 w-5 text-primary mt-0.5 flex-shrink-0" />
              <p className="text-sm text-foreground/90 leading-relaxed">
                We don&apos;t publish a single automated &quot;fair price&quot; number on listings — every parcel of
                land is different. Instead, your assigned local associate walks you through all four reference
                points for your specific plot before you decide on an asking price.
              </p>
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="w-full py-12 md:py-16 px-4">
          <div className="max-w-2xl mx-auto text-center space-y-4">
            <h2 className="text-2xl md:text-3xl font-bold text-foreground text-balance">
              Questions about pricing?
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              Talk to our team about which plan fits your listing, or start selling with a free standard listing
              today.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Button asChild size="lg" className="h-12 px-8">
                <Link href="/sell">
                  List Your Land
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="h-12 px-8 bg-transparent">
                <a href="tel:+919205190063">
                  <Phone className="mr-2 h-4 w-4" />
                  Talk to Our Team
                </a>
              </Button>
            </div>
          </div>
        </section>
      </main>
    </>
  )
}
