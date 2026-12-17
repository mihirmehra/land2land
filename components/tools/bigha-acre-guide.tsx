import type { ReactNode } from "react"

const STANDARD_CONVERSIONS = [
  ["1 Bigha", "0.625 Acre"],
  ["2 Bigha", "1.25 Acre"],
  ["3 Bigha", "1.875 Acre"],
  ["4 Bigha", "2.50 Acre"],
  ["5 Bigha", "3.125 Acre"],
  ["10 Bigha", "6.25 Acre"],
  ["15 Bigha", "9.375 Acre"],
  ["20 Bigha", "12.50 Acre"],
  ["25 Bigha", "15.625 Acre"],
  ["50 Bigha", "31.25 Acre"],
  ["100 Bigha", "62.50 Acre"],
] as const

const STATEWISE = [
  { state: "Haryana", acreSubUnit: "8 Kanal (or 160 Marla)", bighaSqft: "27,225 sq. ft. (Pucca)", acreInBigha: "1.6 Bigha" },
  { state: "Punjab", acreSubUnit: "8 Kanal (or 160 Marla)", bighaSqft: "9,070 – 10,890 sq. ft.", acreInBigha: "4 to 4.8 Bigha" },
  { state: "Uttar Pradesh", acreSubUnit: "32 Biswa (Pucca)", bighaSqft: "27,000 – 27,225 sq. ft.", acreInBigha: "1.6 to 1.613 Bigha" },
  { state: "Rajasthan (Pucca)", acreSubUnit: "32 Biswa", bighaSqft: "27,225 sq. ft.", acreInBigha: "1.6 Bigha" },
  { state: "Rajasthan (Kachha)", acreSubUnit: "50 Biswa", bighaSqft: "17,424 sq. ft.", acreInBigha: "2.5 Bigha" },
  { state: "Gujarat", acreSubUnit: "40 Guntha", bighaSqft: "17,424 sq. ft.", acreInBigha: "2.5 Bigha" },
  { state: "Bihar", acreSubUnit: "32 Kattha (or 100 Decimal)", bighaSqft: "27,220 sq. ft.", acreInBigha: "1.6 Bigha" },
  { state: "Jharkhand", acreSubUnit: "32 Kattha (or 100 Decimal)", bighaSqft: "27,211 sq. ft.", acreInBigha: "1.6 Bigha" },
  { state: "Madhya Pradesh", acreSubUnit: "72.6 Kattha (or Biswa)", bighaSqft: "12,000 sq. ft.", acreInBigha: "3.63 Bigha" },
] as const

const PRACTICAL_EXAMPLES = [
  { conversion: "25 bigha to acre", at14400: "8.2645 acres", at27225: "15.625 acres", at17424: "10 acres" },
  { conversion: "40 bigha to acre", at14400: "13.2231 acres", at27225: "25 acres", at17424: "16 acres" },
] as const

function Source({ domain }: { domain: string }) {
  return (
    <a
      href={`https://${domain}`}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className="whitespace-nowrap text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      ({domain})
    </a>
  )
}

function SectionHeader({ id, eyebrow, title, children }: { id: string; eyebrow: string; title: string; children?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-2">
      <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">{eyebrow}</p>
      <h2 id={id} className="text-balance text-2xl font-bold text-foreground md:text-3xl">{title}</h2>
      {children && <div className="max-w-3xl text-pretty text-base leading-relaxed text-muted-foreground">{children}</div>}
    </div>
  )
}

const thClass = "px-4 py-3 font-semibold"
const tdClass = "px-4 py-3 text-muted-foreground"

export default function BighaAcreGuide() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-14 px-4 pb-16 md:gap-20 md:px-6 md:pb-24">
      <section aria-labelledby="acre-bigha-definition-heading">
        <SectionHeader id="acre-bigha-definition-heading" eyebrow="The basics" title="What are an acre and a bigha?" />
        <div className="grid gap-4 md:grid-cols-2">
          <article className="rounded-2xl border border-border bg-card p-6">
            <h3 className="text-lg font-bold text-foreground">Acre</h3>
            <p className="mt-3 text-pretty leading-relaxed text-muted-foreground">
              An acre is a fixed amount of land area: <strong className="text-foreground">1 Acre = 43,560 sq. ft.</strong> Think of it as an area label that stays the same whether the plot is a long strip or a broad rectangle. Its equivalent is approximately 4,046.86 square metres.
            </p>
          </article>
          <article className="rounded-2xl border border-border bg-card p-6">
            <h3 className="text-lg font-bold text-foreground">Bigha</h3>
            <p className="mt-3 text-pretty leading-relaxed text-muted-foreground">
              A bigha is a traditional, locally sized measure of land. Think of it as a container whose capacity you must check before counting how many you have. The name stays familiar across regions, but the amount of ground it represents does not necessarily stay the same. <Source domain="nwapune.gov.in" />
            </p>
          </article>
        </div>
      </section>

      <section aria-labelledby="standard-table-heading">
        <SectionHeader id="standard-table-heading" eyebrow="Quick reference" title="Bigha to Acre Conversion Table">
          <p>
            Standard Conversion Formula: <strong className="text-foreground">1 Bigha = 0.625 Acre</strong> (1.6 Bigha = 1 Acre)
          </p>
        </SectionHeader>
        <div className="overflow-x-auto rounded-2xl border border-border bg-card md:max-w-xl">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">Standard bigha to acre conversions at 1 bigha = 0.625 acre</caption>
            <thead className="bg-muted text-foreground">
              <tr><th scope="col" className={thClass}>Bigha</th><th scope="col" className={thClass}>Acre</th></tr>
            </thead>
            <tbody>
              {STANDARD_CONVERSIONS.map(([bigha, acre]) => (
                <tr key={bigha} className="border-t border-border">
                  <th scope="row" className="px-4 py-3 font-medium text-foreground">{bigha}</th>
                  <td className={`${tdClass} tabular-nums`}>{acre}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="statewise-table-heading">
        <SectionHeader id="statewise-table-heading" eyebrow="By state" title="Statewise Bigha to Acre Reference Table">
          <p>
            The comparison below shows documented measurement conventions, not a guarantee that every parcel within a state uses the same scale. Rajasthan is particularly useful for understanding the distinction: its land-record rules list different measurement chains and acre equivalents for different areas. <Source domain="landrevenue.rajasthan.gov.in" />
          </p>
        </SectionHeader>
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <caption className="sr-only">Statewise bigha sizes, local sub-units per acre, and bigha per acre</caption>
            <thead className="bg-muted text-foreground">
              <tr>
                <th scope="col" className={thClass}>State/Region</th>
                <th scope="col" className={thClass}>1 Acre in Local Sub-Unit</th>
                <th scope="col" className={thClass}>1 Bigha in Sq. Ft.</th>
                <th scope="col" className={thClass}>1 Acre Equals (In Bigha)</th>
              </tr>
            </thead>
            <tbody>
              {STATEWISE.map((row) => (
                <tr key={row.state} className="border-t border-border">
                  <th scope="row" className="px-4 py-3 font-medium text-foreground">{row.state}</th>
                  <td className={tdClass}>{row.acreSubUnit}</td>
                  <td className={`${tdClass} tabular-nums`}>{row.bighaSqft}</td>
                  <td className={`${tdClass} tabular-nums`}>{row.acreInBigha}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-5 flex max-w-3xl flex-col gap-4 text-pretty text-sm leading-relaxed text-muted-foreground">
          <p>
            Assam government material records 14,400 square feet per bigha, as does West Bengal&apos;s registration guidance. Rajasthan&apos;s documented scales yield the two different values shown above. Acre equivalents are calculated using 43,560 square feet per acre. <Source domain="igr.assam.gov.in" />
          </p>
          <p>
            Even smaller unit names need care. Assam&apos;s bigha contains five kathas of 2,880 square feet each; West Bengal&apos;s contains twenty kathas of 720 square feet each. Matching bigha sizes therefore does not mean every related unit matches. <Source domain="lbsnaa.gov.in" />
          </p>
        </div>
      </section>

      <section aria-labelledby="calculation-heading">
        <SectionHeader id="calculation-heading" eyebrow="The formula" title="How do you calculate bigha to acre?">
          <p>
            Multiply the number of bigha by the confirmed square feet in one local bigha, then divide by 43,560. This converts the original quantity into square feet first and acres second, making the local assumption visible. The formula follows directly from the two unit sizes. <Source domain="nwapune.gov.in" />
          </p>
        </SectionHeader>
        <div className="rounded-2xl bg-primary p-6 text-primary-foreground md:p-8">
          <p className="text-sm font-medium text-primary-foreground/75">Formula</p>
          <p className="mt-2 text-balance text-xl font-bold md:text-2xl">Acres = Bigha × Local square feet per bigha ÷ 43,560</p>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-border bg-card p-6">
            <p className="text-sm leading-relaxed text-muted-foreground">For example, using the 27,225-square-foot convention:</p>
            <p className="mt-2 text-lg font-semibold tabular-nums text-foreground">10 × 27,225 ÷ 43,560 = 6.25 acres.</p>
          </div>
          <div className="rounded-2xl border border-border bg-card p-6">
            <p className="text-sm leading-relaxed text-muted-foreground">Using the 14,400-square-foot convention instead:</p>
            <p className="mt-2 text-lg font-semibold tabular-nums text-foreground">10 × 14,400 ÷ 43,560 ≈ 3.3058 acres.</p>
          </div>
        </div>
        <p className="mt-5 max-w-3xl text-pretty text-sm leading-relaxed text-muted-foreground">
          These are calculated examples using the documented scales, not interchangeable answers for the same local bigha. Keep the full conversion factor during calculation and round only the final result. <Source domain="nwapune.gov.in" />
        </p>
      </section>

      <section aria-labelledby="practical-examples-heading">
        <SectionHeader id="practical-examples-heading" eyebrow="Worked examples" title="Practical Conversion examples: 25 bigha to acre and 40 bigha to acre">
          <p>
            These searches have more than one valid answer because the starting unit varies. Use the column that matches the confirmed land measurement, rather than choosing the most convenient result. All figures below are calculated from the stated square-foot factors. <Source domain="nwapune.gov.in" />
          </p>
        </SectionHeader>
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <caption className="sr-only">25 and 40 bigha converted to acres at three documented bigha sizes</caption>
            <thead className="bg-muted text-foreground">
              <tr>
                <th scope="col" className={thClass}>Conversion</th>
                <th scope="col" className={thClass}>At 14,400 sq ft/bigha</th>
                <th scope="col" className={thClass}>At 27,225 sq ft/bigha</th>
                <th scope="col" className={thClass}>At 17,424 sq ft/bigha</th>
              </tr>
            </thead>
            <tbody>
              {PRACTICAL_EXAMPLES.map((row) => (
                <tr key={row.conversion} className="border-t border-border">
                  <th scope="row" className="px-4 py-3 font-medium text-foreground">{row.conversion}</th>
                  <td className={`${tdClass} tabular-nums`}>{row.at14400}</td>
                  <td className={`${tdClass} tabular-nums`}>{row.at27225}</td>
                  <td className={`${tdClass} tabular-nums`}>{row.at17424}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}
