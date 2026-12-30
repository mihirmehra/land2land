import type { Metadata } from "next"
import LandTypePageTemplate, { type LandTypePageContent } from "@/components/land/land-type-page-template"

// Edit the text below to change what this page shows.
const content: LandTypePageContent = {
  type: "residential_plot",
  slug: "residential-plot",
  label: "Residential Land",
  heroImage: "/images/land/residential-hero.png",

  heroTitle: "Find the Right Residential Land for Sale",
  heroTagline: "Choose from Verified Residential Plots for sale Acrossto essential infrastructure, \nConvenient Connectivity and suitable locations for building your future home.",
  browseButtonLabel: "Browse all Residential Land",
  listButtonLabel: "List Your Land",

  aboutHeading: "About Residential Land",
  aboutText:
    "Find residential land in approved layouts and gated communities. Ready-to-construct parcels with clear titles, road access and utility connections in fast-growing neighbourhoods.",

  highlightsHeading: "What to look for",
  highlights: [
    "Approved residential layouts",
    "Road access & utility connections",
    "Corner and park-facing options",
    "Clear, construction-ready titles",
  ],

  featuredHeading: "Featured Residential Land",
  viewAllLabel: "View all",

  faqEyebrow: "Land2Land guide",
  faqHeading: "Frequently Asked Questions",
  faqIntro:
    "Practical answers to help you evaluate residential land, verify documents, and understand the rules before you buy.",

  exploreHeading: "Explore other land types",
}

export const metadata: Metadata = {
  title: "Residential Land for Sale in India | Land2Land",
  description: content.aboutText,
  keywords: ["Residential Land", "buy land", "sell land", "land for sale", "India land marketplace"],
  openGraph: {
    title: "Residential Land for Sale in India | Land2Land",
    description: content.aboutText,
    type: "website",
  },
  alternates: { canonical: "/land/residential-plot" },
}

export default function ResidentialLandPage() {
  return <LandTypePageTemplate content={content} />
}
