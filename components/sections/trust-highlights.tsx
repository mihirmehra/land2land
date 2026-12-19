import { Headset, MapPin, ShieldCheck, Users, Zap } from "lucide-react"

const HIGHLIGHTS = [
  { title: "Verified Listings", icon: ShieldCheck },
  { title: "Pan India Coverage", icon: MapPin },
  { title: "Connect with Trusted Associates", icon: Users },
  { title: "Hassle-Free Transactions", icon: Zap },
  { title: "Dedicated Support", icon: Headset },
]

export default function TrustHighlights() {
  return (
    <section
      aria-label="Why buyers and sellers trust Land2Land"
      className="bg-ivory px-5 pt-6 sm:px-8 lg:px-0 lg:pt-[clamp(20px,2.1vw,40px)]"
    >
      <ul className="mx-auto grid w-full max-w-[1700px] grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-5 xl:w-[89%] xl:gap-[clamp(12px,2vw,38px)]">
        {HIGHLIGHTS.map(({ title, icon: Icon }, index) => (
          <li
            key={title}
            className={`flex min-h-16 items-center gap-3 rounded-[clamp(14px,1.3vw,24px)] bg-sage/70 px-4 py-3 transition-colors hover:bg-sage xl:min-h-[clamp(64px,4.8vw,90px)] xl:gap-[clamp(10px,1.1vw,20px)] xl:px-[clamp(14px,1.6vw,30px)] ${
              index === HIGHLIGHTS.length - 1 ? "col-span-2 sm:col-span-1" : ""
            }`}
          >
            <Icon
              className="size-7 shrink-0 text-brand xl:size-[clamp(26px,2vw,38px)]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span className="text-balance font-heading text-sm font-semibold leading-snug text-forest xl:text-[clamp(14px,0.95vw,18px)]">
              {title}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
