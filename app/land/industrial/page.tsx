import type { Metadata } from "next"
import LandTypePageTemplate, { type LandTypePageContent } from "@/components/land/land-type-page-template"

// Edit the text below to change what this page shows.
const content: LandTypePageContent = {
  type: "industrial",
  slug: "industrial",
  label: "Industrial Land",
  heroImage: "/images/land/industrial-hero.png",

  heroTitle: "Industrial Land for Sale",
  heroTagline: "Browse Industrial Land across manufacturing zones and logistics corridors with land suited for factories, warehouses and industrial facilities based on your infrastructure and operational requirements",
  browseButtonLabel: "Browse all Industrial",
  listButtonLabel: "List Your Land",

  aboutHeading: "About Industrial Land",
  aboutText:
    "Buy industrial land and plots in notified industrial zones, SEZs and logistics corridors — with power, water and road infrastructure suited for manufacturing, warehousing and storage.",

  highlightsHeading: "What to look for",
  highlights: [
    "Located in notified industrial zones",
    "Heavy power & water availability",
    "Wide approach roads for logistics",
    "Suited for factories & warehouses",
  ],

  featuredHeading: "Featured Industrial Land",
  viewAllLabel: "View all",

  faqEyebrow: "Land2Land guide",
  faqHeading: "Frequently Asked Questions",
  faqIntro:
    "Practical answers to help you evaluate industrial land, verify documents, and understand the rules before you buy.",

  exploreHeading: "Explore other land types",
}

export const metadata: Metadata = {
  title: "Industrial Land for Sale in India | Land2Land",
  description: content.aboutText,
  keywords: ["Industrial Land", "buy land", "sell land", "land for sale", "India land marketplace"],
  openGraph: {
    title: "Industrial Land for Sale in India | Land2Land",
    description: content.aboutText,
    type: "website",
  },
  alternates: { canonical: "/land/industrial" },
}

export default function IndustrialLandPage() {
  return <LandTypePageTemplate content={content} />
}
