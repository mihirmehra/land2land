import { BadgeCheck, IndianRupee, MapPinned, PhoneCall, ShieldCheck } from "lucide-react"

const HIGHLIGHTS = [
  {
    title: "Verified Listings",
    description: "Properties with genuine documents and details.",
    icon: BadgeCheck,
  },
  {
    title: "Direct Contact",
    description: "Talk straight to owners and trusted associates.",
    icon: PhoneCall,
  },
  {
    title: "Transparent Pricing",
    description: "Clear prices and no hidden surprises.",
    icon: IndianRupee,
  },
  {
    title: "Secure & Trusted",
    description: "Your information stays protected with us.",
    icon: ShieldCheck,
  },
  {
    title: "Pan India Reach",
    description: "Land listings across states and regions.",
    icon: MapPinned,
  },
]

export default function TrustHighlights() {
  return (
    <section aria-label="Why buyers and sellers trust Land2Land" className="bg-ivory px-4 pb-10 pt-8 sm:pb-14 sm:pt-10">
      <ul className="mx-auto grid max-w-6xl grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-5">
        {HIGHLIGHTS.map(({ title, description, icon: Icon }, index) => (
          <li
            key={title}
            className={`flex items-center gap-4 rounded-2xl border border-line bg-white p-4 shadow-sm transition-shadow hover:shadow-md lg:flex-col lg:items-start lg:gap-3 lg:p-5 ${
              index === HIGHLIGHTS.length - 1 ? "sm:col-span-2 lg:col-span-1" : ""
            }`}
          >
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-sage text-brand">
              <Icon className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <h3 className="font-heading text-base font-bold text-forest">{title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">{description}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
