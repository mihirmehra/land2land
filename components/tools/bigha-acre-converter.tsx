"use client"

import { useState } from "react"
import { ArrowDown, RotateCcw } from "lucide-react"

const SQFT_PER_ACRE = 43_560

const REGIONS = [
  { id: "haryana", name: "Haryana", unit: "1 bigha = 27,225 sq ft", sqftMin: 27_225, sqftMax: 27_225, acreUnit: "8 Kanal (or 160 Marla)", note: "Pucca; 1 acre = 1.6 bigha" },
  { id: "punjab", name: "Punjab", unit: "1 bigha = 9,070–10,890 sq ft", sqftMin: 9_070, sqftMax: 10_890, acreUnit: "8 Kanal (or 160 Marla)", note: "Local bigha size varies; 1 acre = 4–4.8 bigha" },
  { id: "uttar-pradesh", name: "Uttar Pradesh", unit: "1 bigha = 27,000–27,225 sq ft", sqftMin: 27_000, sqftMax: 27_225, acreUnit: "32 Biswa (pucca)", note: "Pucca convention; local measures can vary" },
  { id: "rajasthan-pucca", name: "Rajasthan (pucca)", unit: "1 bigha = 27,225 sq ft", sqftMin: 27_225, sqftMax: 27_225, acreUnit: "32 Biswa", note: "32 biswa per bigha" },
  { id: "rajasthan-kachha", name: "Rajasthan (kachha)", unit: "1 bigha = 17,424 sq ft", sqftMin: 17_424, sqftMax: 17_424, acreUnit: "50 Biswa", note: "50 biswa per bigha" },
  { id: "gujarat", name: "Gujarat", unit: "1 bigha = 17,424 sq ft", sqftMin: 17_424, sqftMax: 17_424, acreUnit: "40 Guntha", note: "Reference convention shown in the supplied guide" },
  { id: "bihar", name: "Bihar", unit: "1 bigha = 27,220 sq ft", sqftMin: 27_220, sqftMax: 27_220, acreUnit: "32 Kattha (or 100 Decimal)", note: "32 kattha per bigha" },
  { id: "jharkhand", name: "Jharkhand", unit: "1 bigha = 27,211 sq ft", sqftMin: 27_211, sqftMax: 27_211, acreUnit: "32 Kattha (or 100 Decimal)", note: "32 kattha per bigha" },
  { id: "madhya-pradesh", name: "Madhya Pradesh", unit: "1 bigha = 12,000 sq ft", sqftMin: 12_000, sqftMax: 12_000, acreUnit: "72.6 Kattha (or Biswa)", note: "72.6 kattha / biswa per acre reference" },
  { id: "assam", name: "Assam", unit: "1 bigha = 14,400 sq ft", sqftMin: 14_400, sqftMax: 14_400, acreUnit: "Not listed in the reference table", note: "5 katha per bigha" },
  { id: "west-bengal", name: "West Bengal", unit: "1 bigha = 14,400 sq ft", sqftMin: 14_400, sqftMax: 14_400, acreUnit: "Not listed in the reference table", note: "20 katha per bigha" },
  { id: "custom", name: "Custom local measure", unit: "Enter your local sq ft value", sqftMin: 0, sqftMax: 0, acreUnit: "Enter local reference", note: "Use the conversion confirmed for your parcel" },
] as const

function formatAcres(value: number) {
  return value.toLocaleString("en-IN", { maximumFractionDigits: 4 })
}

export default function BighaAcreConverter() {
  const [bigha, setBigha] = useState("1")
  const [regionId, setRegionId] = useState<string>("haryana")
  const [customSqft, setCustomSqft] = useState("")
  const selectedRegion = REGIONS.find((region) => region.id === regionId) ?? REGIONS[0]
  const amount = Number(bigha)
  const enteredCustomSqft = Number(customSqft)
  const isCustom = selectedRegion.id === "custom"
  const sqftMin = isCustom ? enteredCustomSqft : selectedRegion.sqftMin
  const sqftMax = isCustom ? enteredCustomSqft : selectedRegion.sqftMax
  const isValidAmount = bigha.trim() !== "" && Number.isFinite(amount) && amount >= 0
  const isValidFactor = Number.isFinite(sqftMin) && sqftMin > 0 && sqftMax >= sqftMin
  const acresMin = isValidAmount && isValidFactor ? (amount * sqftMin) / SQFT_PER_ACRE : null
  const acresMax = isValidAmount && isValidFactor ? (amount * sqftMax) / SQFT_PER_ACRE : null
  const result = acresMin === null || acresMax === null
    ? "—"
    : acresMin === acresMax
      ? formatAcres(acresMin)
      : `${formatAcres(acresMin)}–${formatAcres(acresMax)}`

  return (
    <div>
      <section aria-labelledby="converter-heading" className="mx-auto w-full max-w-6xl px-4 py-10 md:px-6 md:py-16">
        <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">Land measurement tool</p>
            <h1 id="converter-heading" className="mt-3 text-balance text-4xl font-bold tracking-tight text-foreground md:text-5xl">Convert Bigha to Acre: Guide and Examples</h1>
            <p className="mt-4 max-w-xl text-pretty text-base leading-relaxed text-muted-foreground">Convert bigha to acres using a regional land-measurement reference. Choose the local convention for your parcel, or enter a custom square-foot value.</p>
            <aside className="mt-7 rounded-xl border border-border bg-muted/40 p-4">
              <p className="text-sm leading-relaxed text-muted-foreground"><strong className="text-foreground">Bigha is not a fixed national unit.</strong> The supplied reference lists different sizes across states and even two conventions in Rajasthan. Treat these as documented reference values, not a substitute for the measurement recorded by the local revenue authority.</p>
            </aside>
          </div>

          <div className="rounded-3xl border border-border bg-card p-5 shadow-sm md:p-8">
            <div className="flex items-center justify-between gap-4">
              <div><p className="text-sm font-medium text-muted-foreground">Enter area</p><h2 className="mt-1 text-xl font-bold text-foreground">Bigha <span className="font-normal text-muted-foreground">to</span> Acre</h2></div>
              <button type="button" onClick={() => { setBigha("1"); setRegionId("haryana"); setCustomSqft("") }} aria-label="Reset to one bigha in Haryana" className="inline-flex size-11 items-center justify-center rounded-full border border-border text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><RotateCcw aria-hidden="true" size={18} /></button>
            </div>

            <label htmlFor="bigha-region" className="mt-7 block text-sm font-semibold text-foreground">State or local convention</label>
            <select id="bigha-region" value={regionId} onChange={(event) => setRegionId(event.target.value)} className="mt-2 h-12 w-full rounded-xl border border-input bg-background px-4 text-base text-foreground shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-describedby="region-reference">
              {REGIONS.map((region) => <option key={region.id} value={region.id}>{region.name}</option>)}
            </select>
            <p id="region-reference" className="mt-2 text-sm leading-relaxed text-muted-foreground">{selectedRegion.unit}. {selectedRegion.note}.</p>

            {isCustom && (
              <div className="mt-5">
                <label htmlFor="custom-sqft" className="block text-sm font-semibold text-foreground">Square feet in one local bigha</label>
                <input id="custom-sqft" type="number" inputMode="decimal" min="0.01" step="any" value={customSqft} onChange={(event) => setCustomSqft(event.target.value)} className="mt-2 h-12 w-full rounded-xl border border-input bg-background px-4 text-base text-foreground shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-describedby="custom-sqft-hint" />
                <p id="custom-sqft-hint" className="mt-2 text-sm leading-relaxed text-muted-foreground">Enter the local bigha area confirmed by your land record or revenue office.</p>
              </div>
            )}

            <label htmlFor="bigha-value" className="mt-5 block text-sm font-semibold text-foreground">Bigha</label>
            <input id="bigha-value" type="number" inputMode="decimal" min="0" step="any" value={bigha} onChange={(event) => setBigha(event.target.value)} className="mt-2 h-14 w-full rounded-xl border border-input bg-background px-4 text-lg text-foreground shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-describedby="bigha-result" />
            <div className="my-5 flex items-center justify-center text-primary" aria-hidden="true"><ArrowDown size={20} /></div>
            <div id="bigha-result" aria-live="polite" aria-atomic="true" className="rounded-2xl bg-primary p-5 text-primary-foreground md:p-6">
              <p className="text-sm font-medium text-primary-foreground/75">Approximate area in acres</p>
              <p className="mt-2 break-words text-4xl font-bold tabular-nums md:text-5xl">{result}</p>
              <p className="mt-2 text-sm text-primary-foreground/75">{acresMin !== null && acresMax !== null && acresMin !== acresMax ? "acre range" : "acre"}{acresMin !== 1 || acresMax !== 1 ? "s" : ""}</p>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-muted-foreground">Calculation: Bigha × local square feet per bigha ÷ 43,560. {isValidFactor ? `Selected factor: ${sqftMin.toLocaleString("en-IN")}${sqftMax !== sqftMin ? `–${sqftMax.toLocaleString("en-IN")}` : ""} sq ft per bigha.` : "Enter a valid local square-foot factor to calculate."}</p>
          </div>
        </div>
      </section>

    </div>
  )
}
