import type { ReactNode } from "react"
import Image from "next/image"
import { Leaf, ShieldCheck, Handshake } from "lucide-react"

/*
 * Hero composition (reference: 1881 x 836)
 * - The photo "stage" is an absolutely positioned layer that stops `--hero-overhang` above the
 *   bottom of the section, so the search panel (passed as children) naturally straddles its edge.
 * - All vertical rhythm uses vw-based clamp() values so the whole first screen scales together.
 */
export default function BannerImage({ children }: { children?: ReactNode }) {
  return (
    <section
      aria-labelledby="home-banner-title"
      className="relative isolate w-full bg-ivory [--hero-overhang:6rem] md:[--hero-overhang:clamp(60px,5.1vw,98px)]"
    >
      <div className="absolute inset-x-0 top-0 -z-10 overflow-hidden" style={{ bottom: "var(--hero-overhang)" }}>
        <Image
          src="/images/hero-farmland-banner.png"
          alt=""
          fill
          priority
          quality={80}
          sizes="100vw"
          className="object-cover object-[30%_40%] md:object-[50%_38%]"
        />
        {/* Soft ivory wash keeps the dark-green type readable without darkening the landscape */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-ivory/85 via-ivory/60 to-ivory/0 md:from-ivory/80 md:via-ivory/35 md:to-ivory/0 lg:via-ivory/25"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-1/4 bg-gradient-to-t from-ivory/70 to-ivory/0"
        />
      </div>

      <div className="relative">
        <div className="px-5 pt-6 sm:px-8 sm:pt-8 md:pt-10 lg:px-[5.8%] lg:pt-[clamp(24px,2.9vw,56px)]">
          <div className="max-w-[min(100%,44rem)] lg:max-w-[min(62%,62rem)]">
            <p className="inline-flex items-center gap-2 rounded-full border border-line bg-white/85 px-3.5 py-1.5 text-xs font-semibold text-forest shadow-sm backdrop-blur-sm sm:text-sm lg:h-[clamp(32px,2.2vw,42px)] lg:px-[clamp(12px,1vw,20px)] lg:text-[clamp(13px,0.9vw,17px)]">
              <Leaf className="size-4 text-brand lg:size-[clamp(14px,1vw,19px)]" aria-hidden="true" />
              India&apos;s Verified Land Marketplace
            </p>

            <h1
              id="home-banner-title"
              className="mt-4 text-balance font-heading text-[clamp(2.125rem,9vw,2.9rem)] font-extrabold leading-[1.04] tracking-[-0.04em] text-forest sm:text-[clamp(2.6rem,6.4vw,3.4rem)] md:text-[clamp(2.75rem,5.4vw,3.75rem)] lg:mt-[clamp(10px,0.85vw,16px)] lg:whitespace-nowrap lg:text-[clamp(2.75rem,4.35vw,5.125rem)] lg:leading-[1.02] lg:tracking-[-0.045em]"
            >
              <span className="text-brand">Land</span> for Sale in India
            </h1>

            <p className="mt-3 max-w-[40rem] text-pretty text-[15px] font-medium leading-[1.4] text-forest/90 sm:text-base md:text-lg lg:mt-[clamp(8px,0.8vw,15px)] lg:max-w-[min(100%,37vw)] lg:text-[clamp(1rem,1.25vw,1.5rem)] lg:leading-[1.35]">
              Browse verified agricultural and residential plots, and commercial properties across India — or list your
              land directly to connect with genuine buyers.
            </p>

            <ul className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-semibold text-forest lg:mt-[clamp(10px,0.7vw,14px)] lg:gap-x-[clamp(16px,1.3vw,26px)] lg:text-[clamp(0.875rem,1vw,1.1875rem)]">
              <li className="flex items-center gap-2">
                <ShieldCheck className="size-5 text-brand lg:size-[clamp(18px,1.4vw,26px)]" aria-hidden="true" />
                Verified Listings
              </li>
              <li aria-hidden="true" className="hidden h-[1.4em] w-px bg-forest/25 sm:block" />
              <li className="flex items-center gap-2">
                <Handshake className="size-5 text-brand lg:size-[clamp(18px,1.4vw,26px)]" aria-hidden="true" />
                Trusted Community
              </li>
            </ul>
          </div>
        </div>

        <p
          aria-hidden="true"
          className="pointer-events-none absolute right-[6%] top-[clamp(24px,3.2vw,60px)] hidden -rotate-3 whitespace-nowrap font-hand text-[clamp(2.75rem,3.7vw,4.5rem)] leading-none text-forest lg:block"
        >
          Buy <span className="text-brand">•</span> Sell <span className="text-brand">•</span> Invest
          <span className="mx-auto mt-1 block h-[3px] w-[78%] -rotate-1 rounded-full bg-forest/70" />
        </p>

        <div className="mt-6 sm:mt-7 lg:mt-[clamp(14px,1.45vw,27px)]">{children}</div>
      </div>
    </section>
  )
}
