import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Lands for Sale | Land2Land",
  description:
    "Browse verified residential, commercial, agricultural and industrial lands for sale across India on Land2Land.",
  alternates: {
    canonical: "https://land2land.com/properties/lands",
  },
}

export default function LandsLayout({ children }: { children: React.ReactNode }) {
  return children
}
