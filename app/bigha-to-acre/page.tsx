import type { Metadata } from "next"
import BighaAcreConverter from "@/components/tools/bigha-acre-converter"
import BighaAcreGuide from "@/components/tools/bigha-acre-guide"

export const metadata: Metadata = {
  title: "Convert Bigha to Acre: Guide, Table and Examples | Land2Land",
  description: "Convert bigha to acre with a free calculator. 1 bigha = 0.625 acre (1.6 bigha = 1 acre) on the standard scale, plus a statewise reference table, the conversion formula, and 25 and 40 bigha examples.",
  alternates: { canonical: "https://land2land.com/bigha-to-acre" },
}

export default function BighaToAcrePage() {
  return (
    <main className="min-h-[60vh] bg-background">
      <BighaAcreConverter />
      <BighaAcreGuide />
    </main>
  )
}
