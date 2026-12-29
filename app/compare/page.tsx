import type { Metadata } from "next"
import CompareView from "@/components/property/compare-view"

export const metadata: Metadata = {
  title: "Compare Properties | Land2Land",
  description: "Compare up to three land listings side by side on price, area, location, access and verified records.",
  robots: { index: false, follow: true },
}

export default function ComparePage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <CompareView />
    </main>
  )
}
