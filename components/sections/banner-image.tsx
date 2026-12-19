import Image from "next/image"
import { Leaf, ShieldCheck, Users } from "lucide-react"

export default function BannerImage() {
  return (
    <section
      aria-labelledby="home-banner-title"
      className="relative isolate w-full overflow-hidden bg-ivory"
    >
      <Image
        src="/images/hero-farmland-banner.png"
        alt=""
        fill
        priority
        quality={80}
        sizes="100vw"
        className="-z-20 object-cover object-[32%_center] sm:object-center"
      />
      {/* Soft ivory wash keeps the dark-green type readable without darkening the landscape */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-gradient-to-r from-ivory/90 via-ivory/65 to-ivory/0 sm:from-ivory/85 sm:via-ivory/55 lg:from-ivory/80 lg:via-ivory/40 lg:to-ivory/0"
      />

      <div className="mx-auto flex w-full max-w-7xl items-start justify-between gap-8 px-5 pb-28 pt-10 sm:px-8 sm:pb-32 sm:pt-14 lg:px-10 lg:pb-36 lg:pt-16 xl:pl-16">
        <div className="max-w-2xl space-y-5 sm:space-y-6">
          <p className="inline-flex items-center gap-2 rounded-full border border-line bg-white/85 px-3.5 py-1.5 text-xs font-semibold text-forest shadow-sm backdrop-blur-sm sm:text-sm">
            <Leaf className="h-4 w-4 text-brand" aria-hidden="true" />
            India&apos;s Verified Land Marketplace
          </p>

          <h1
            id="home-banner-title"
            className="text-balance font-heading text-[clamp(2.5rem,6vw,4.75rem)] font-extrabold leading-[1.05] tracking-tight text-forest"
          >
            <span className="text-brand">Land</span> for Sale in India
          </h1>

          <p className="max-w-xl text-pretty text-base font-medium leading-relaxed text-forest/90 sm:text-lg">
            Browse verified agricultural and residential plots, and commercial properties across India — or list your
            land directly to connect with genuine buyers.
          </p>

          <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-sm font-semibold text-forest">
            <li className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-brand" aria-hidden="true" />
              Verified Listings
            </li>
            <li aria-hidden="true" className="hidden h-5 w-px bg-forest/25 sm:block" />
            <li className="flex items-center gap-2">
              <Users className="h-5 w-5 text-brand" aria-hidden="true" />
              Trusted Community
            </li>
          </ul>
        </div>

        <p
          aria-hidden="true"
          className="hidden shrink-0 -rotate-3 self-center whitespace-nowrap pr-4 pt-6 font-hand text-5xl leading-none text-forest md:block lg:text-6xl xl:pr-10 xl:text-7xl"
        >
          Buy <span className="text-brand">•</span> Sell <span className="text-brand">•</span> Invest
        </p>
      </div>
    </section>
  )
}
