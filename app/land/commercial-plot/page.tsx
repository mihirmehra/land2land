import type { Metadata } from "next"
import LandTypePageTemplate, { type LandTypePageContent } from "@/components/land/land-type-page-template"

// Edit the text below to change what this page shows.
const content: LandTypePageContent = {
  type: "commercial_plot",
  slug: "commercial-plot",
  label: "Commercial Land",
  heroImage: "/images/land/commercial-hero.png",

  heroTitle: "Commercial Land for Sale in Strategic Locations",
  heroTagline: "Access Verified Commercial plot and land for sale across emerging business hubs, established markets and well connected locations suited for shops, offices and commercial developments",
  browseButtonLabel: "Browse all Commercial Land",
  listButtonLabel: "List Your Land",

  aboutHeading: "About Commercial Land",
  aboutText:
    "Discover commercial land on main roads, highways and high-footfall locations — ideal for retail, offices, showrooms and mixed-use development with strong rental and appreciation potential.",

  highlightsHeading: "What to look for",
  highlights: [
    "High-visibility road frontage",
    "Commercial zoning & approvals",
    "Strong appreciation potential",
    "Suited for retail, office or mixed-use",
  ],

  featuredHeading: "Featured Commercial Land",
  viewAllLabel: "View all",

  faqEyebrow: "Land2Land guide",
  faqHeading: "Frequently Asked Questions",
  faqIntro:
    "Practical answers to help you evaluate commercial land, verify documents, and understand the rules before you buy.",

  exploreHeading: "Explore other land types",
}

export const metadata: Metadata = {
  title: "Commercial Land for Sale in India | Land2Land",
  description: content.aboutText,
  keywords: ["Commercial Land", "buy land", "sell land", "land for sale", "India land marketplace"],
  openGraph: {
    title: "Commercial Land for Sale in India | Land2Land",
    description: content.aboutText,
    type: "website",
  },
  alternates: { canonical: "/land/commercial-plot" },
}

export default function CommercialLandPage() {
  return <LandTypePageTemplate content={content} />
}
