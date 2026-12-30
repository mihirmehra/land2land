import type { Metadata } from "next"
import LandTypePageTemplate, { type LandTypePageContent } from "@/components/land/land-type-page-template"

// Edit the text below to change what this page shows.
const content: LandTypePageContent = {
  type: "farmland",
  slug: "farmland",
  label: "Farmland",
  heroImage: "/images/land/farmland-hero.png",

  heroTitle: "Farmland for Sale Across India",
  heroTagline: "Managed farmland and orchard properties and farmhouse plots that brings you \ncloser to nature while supporting your long term land owenership goals.",
  browseButtonLabel: "Browse all Farmland",
  listButtonLabel: "List Your Land",

  aboutHeading: "About Farmland",
  aboutText:
    "Explore managed farmland, farmhouse plots and weekend-retreat land near cities — combining green living, orchards and plantations with long-term land appreciation.",

  highlightsHeading: "What to look for",
  highlights: [
    "Managed & gated farmland options",
    "Ideal for farmhouses & orchards",
    "Green, low-density surroundings",
    "Long-term appreciation near cities",
  ],

  featuredHeading: "Featured Farmland",
  viewAllLabel: "View all",

  faqEyebrow: "Land2Land guide",
  faqHeading: "Frequently Asked Questions",
  faqIntro:
    "Practical answers to help you evaluate farmland, verify documents, and understand the rules before you buy.",

  exploreHeading: "Explore other land types",
}

export const metadata: Metadata = {
  title: "Farmland for Sale in India | Land2Land",
  description: content.aboutText,
  keywords: ["Farmland", "buy land", "sell land", "land for sale", "India land marketplace"],
  openGraph: {
    title: "Farmland for Sale in India | Land2Land",
    description: content.aboutText,
    type: "website",
  },
  alternates: { canonical: "/land/farmland" },
}

export default function FarmlandPage() {
  return <LandTypePageTemplate content={content} />
}
