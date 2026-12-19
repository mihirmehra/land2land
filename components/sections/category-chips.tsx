import Link from "next/link"
import { ArrowRight, Building2, House, MapPin } from "lucide-react"

const CATEGORIES = [
  { name: "Agricultural Land", icon: MapPin, href: "/land/agricultural" },
  { name: "Residential Land", icon: House, href: "/land/residential-plot" },
  { name: "Commercial Land", icon: Building2, href: "/land/commercial-plot" },
  { name: "Industrial Land", icon: Building2, href: "/land/industrial" },
  { name: "Farmland", icon: MapPin, href: "/land/farmland" },
  { name: "Vacant Land", icon: House, href: "/land/vacant" },
  { name: "Abadi Land", icon: House, href: "/land/abadi-land" },
]

export default function CategoryChips() {
  return (
    <section
      aria-labelledby="home-categories-title"
      className="bg-ivory px-5 pb-8 pt-6 sm:px-8 lg:px-0 lg:pb-[clamp(28px,2.4vw,48px)] lg:pt-[clamp(18px,1.6vw,30px)]"
    >
      <div className="mx-auto w-full max-w-[1700px] xl:w-[89%]">
        <div className="mb-3 flex items-center justify-between gap-4">
          <h2 id="home-categories-title" className="text-xs font-bold uppercase tracking-wider text-ink-soft">
            Explore Properties by Category
          </h2>
          <Link
            href="/properties"
            className="flex items-center gap-1 text-xs font-bold text-brand transition-colors hover:text-forest"
          >
            View All
            <ArrowRight className="size-3" aria-hidden="true" />
          </Link>
        </div>
        <ul className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide lg:flex-wrap lg:overflow-visible">
          {CATEGORIES.map(({ name, icon: Icon, href }) => (
            <li key={name} className="shrink-0">
              <Link
                href={href}
                className="group flex items-center gap-2 whitespace-nowrap rounded-full border border-line bg-white px-4 py-2 transition-all duration-200 hover:border-brand/40 hover:shadow-sm"
              >
                <span className="rounded-md bg-sage p-1 text-forest">
                  <Icon className="size-3.5" aria-hidden="true" />
                </span>
                <span className="text-sm font-semibold text-ink transition-colors group-hover:text-brand">{name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
