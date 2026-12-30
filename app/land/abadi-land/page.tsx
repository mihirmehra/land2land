import type { Metadata } from "next"
import LandTypePageTemplate, { type LandTypePageContent } from "@/components/land/land-type-page-template"

// Edit the text below to change what this page shows.
const content: LandTypePageContent = {
  type: "abadi_land",
  slug: "abadi-land",
  label: "Abadi Land",
  heroImage: "/images/land/abadi-hero.png",

  heroTitle: "Abadi Land for Sale",
  heroTagline: "View Abadi land within established village settlements and developing rural locations. Consider residential opportunities while understanding ownership records, local infrastructure and applicable construction permissions",
  browseButtonLabel: "Browse all Abadi Land",
  listButtonLabel: "List Your Land",

  aboutHeading: "About Abadi Land",
  aboutText:
    "Abadi land refers to inhabited or settlement land found in rural and semi-urban areas, typically within village boundaries. These parcels carry historical residential use rights and are increasingly in demand for development near expanding towns.",

  highlightsHeading: "What to look for",
  highlights: [
    "Established village settlement land",
    "Historical residential use rights",
    "Proximity to village infrastructure",
    "Strong demand near expanding towns",
  ],

  featuredHeading: "Featured Abadi Land",
  viewAllLabel: "View all",

  faqEyebrow: "Land2Land guide",
  faqHeading: "Frequently Asked Questions",
  faqIntro:
    "Practical answers to help you evaluate abadi land, verify documents, and understand the rules before you buy.",

  exploreHeading: "Explore other land types",
}

export const metadata: Metadata = {
  title: "Abadi Land for Sale in India | Land2Land",
  description: content.aboutText,
  keywords: ["Abadi Land", "buy land", "sell land", "land for sale", "India land marketplace"],
  openGraph: {
    title: "Abadi Land for Sale in India | Land2Land",
    description: content.aboutText,
    type: "website",
  },
  alternates: { canonical: "/land/abadi-land" },
}

export default function AbadiLandPage() {
  return <LandTypePageTemplate content={content} />
}
