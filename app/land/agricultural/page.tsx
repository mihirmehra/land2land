import type { Metadata } from "next"
import LandTypePageTemplate, { type LandTypePageContent } from "@/components/land/land-type-page-template"

// Edit the text below to change what this page shows.
const content: LandTypePageContent = {
  type: "agricultural",
  slug: "agricultural",
  label: "Agricultural Land",
  heroImage: "/images/land/agricultural-hero.png",

  heroTitle: "Explore Agricultural Land for Sale in India",
  heroTagline: "Verified Fertile land for farming, cultivation and agricultural ventures.\nFind Properties that match your budget, farming requirements and state-specific purchase eligibility",
  browseButtonLabel: "Browse all Agricultural",
  listButtonLabel: "List Your Land",

  aboutHeading: "About Agricultural Land",
  aboutText:
    "Buy and sell agricultural land across India — fertile parcels suited for crop cultivation, dairy, poultry and agri-businesses. Verified ownership, clear titles and transparent pricing per acre, bigha or hectare.",

  highlightsHeading: "What to look for",
  highlights: [
    "Clear title & verified ownership records",
    "Water and irrigation access details",
    "Soil type and crop suitability",
    "Priced per acre, bigha or hectare",
  ],

  featuredHeading: "Featured Agricultural Land",
  viewAllLabel: "View all",

  faqEyebrow: "Land2Land guide",
  faqHeading: "Frequently Asked Questions",
  faqIntro:
    "Practical answers to help you evaluate agricultural land, verify documents, and understand the rules before you buy.",

  exploreHeading: "Explore other land types",
}

export const metadata: Metadata = {
  title: "Agricultural Land for Sale in India | Land2Land",
  description: content.aboutText,
  keywords: ["Agricultural Land", "buy land", "sell land", "land for sale", "India land marketplace"],
  openGraph: {
    title: "Agricultural Land for Sale in India | Land2Land",
    description: content.aboutText,
    type: "website",
  },
  alternates: { canonical: "/land/agricultural" },
}

export default function AgriculturalLandPage() {
  return <LandTypePageTemplate content={content} />
}
