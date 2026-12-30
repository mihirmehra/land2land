import type { Metadata } from "next"
import LandTypePageTemplate, { type LandTypePageContent } from "@/components/land/land-type-page-template"

// Edit the text below to change what this page shows.
const content: LandTypePageContent = {
  type: "vacant",
  slug: "vacant",
  label: "Vacant / Other Land",
  heroImage: "/images/land/vacant-hero.png",

  heroTitle: "Vacant Land for your future plan",
  heroTagline: "Open and unclassified land parcels across different locations, sizes and budgets, suitable for future development or long term ownership, subject to applicable land-use permissions  ",
  browseButtonLabel: "Browse all Vacant Land",
  listButtonLabel: "List Your Land",

  aboutHeading: "About Vacant / Other Land",
  aboutText:
    "Browse vacant, open and unclassified land parcels of all sizes and purposes — flexible options for investors and buyers looking for raw land with future potential.",

  highlightsHeading: "What to look for",
  highlights: [
    "Flexible, multi-purpose parcels",
    "Range of sizes and price points",
    "Verified ownership & boundaries",
    "Strong long-term hold potential",
  ],

  featuredHeading: "Featured Vacant / Other Land",
  viewAllLabel: "View all",

  faqEyebrow: "Land2Land guide",
  faqHeading: "Frequently Asked Questions",
  faqIntro:
    "Practical answers to help you evaluate vacant / other land, verify documents, and understand the rules before you buy.",

  exploreHeading: "Explore other land types",
}

export const metadata: Metadata = {
  title: "Vacant / Other Land for Sale in India | Land2Land",
  description: content.aboutText,
  keywords: ["Vacant Land", "buy land", "sell land", "land for sale", "India land marketplace"],
  openGraph: {
    title: "Vacant / Other Land for Sale in India | Land2Land",
    description: content.aboutText,
    type: "website",
  },
  alternates: { canonical: "/land/vacant" },
}

export default function VacantLandPage() {
  return <LandTypePageTemplate content={content} />
}
