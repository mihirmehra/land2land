"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowRight, Star } from "lucide-react"
import { Button } from "@/components/ui/button"

const slides = [
  { src: "/banners/banner-agricultural.webp", alt: "Aerial view of agricultural land and green fields" },
  { src: "/banners/land-banner-2.png", alt: "Land parcels beside a major road" },
  { src: "/banners/land-banner-3.png", alt: "Aerial view of planned industrial land" },
  { src: "/banners/land-banner-4.png", alt: "Residential plots arranged along new roads" },
]

export default function MedianPromoCarousel() {
  const [activeSlide, setActiveSlide] = useState(0)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return

    const timer = window.setInterval(() => {
      setActiveSlide((current) => (current + 1) % slides.length)
    }, 6500)

    return () => window.clearInterval(timer)
  }, [paused])

  return (
    <section
      aria-label="Premium land opportunities"
      aria-roledescription="carousel"
      className="relative isolate flex min-h-[182px] overflow-hidden rounded-[18px] bg-primary text-primary-foreground shadow-md sm:min-h-[260px] sm:rounded-[28px]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false)
      }}
    >
      <div className="absolute inset-0 -z-20" aria-hidden="true">
        {slides.map((slide, index) => (
          <Image
            key={slide.src}
            src={slide.src}
            alt={index === activeSlide ? slide.alt : ""}
            fill
            priority={index === 0}
            loading={index === 0 ? "eager" : "lazy"}
            sizes="(max-width: 672px) calc(100vw - 32px), 920px"
            className={`object-cover object-center transition-opacity duration-700 motion-reduce:transition-none ${index === activeSlide ? "opacity-100" : "opacity-0"}`}
          />
        ))}
      </div>
      <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(0,55,29,0.90)_0%,rgba(0,70,35,0.62)_48%,rgba(0,60,30,0.08)_100%)]" aria-hidden="true" />

      <div className="flex w-full flex-col items-start justify-center p-3 pr-12 sm:max-w-[70%] sm:p-8 sm:pr-20">
        <span className="inline-flex items-center gap-1 rounded-full border border-primary-foreground/25 bg-primary-foreground/10 px-2 py-1 text-[12px] font-semibold text-primary-foreground backdrop-blur-sm sm:text-xs">
          <Star className="size-3 shrink-0 fill-current" aria-hidden="true" />
          Premium Land Opportunities
        </span>

        <h2 className="mt-1.5 max-w-[19rem] text-[21px] font-bold leading-[1.15] tracking-[-0.035em] text-primary-foreground sm:mt-3 sm:text-[34px]">
          Invest in Land,
          <br />
          Build a Better Future
        </h2>

        <p className="mt-1 max-w-[19rem] text-[12px] leading-[1.35] text-primary-foreground/90 sm:mt-2 sm:text-base">
          Explore verified and premium land listings across India.
        </p>

        <Button
          asChild
          size="sm"
          className="mt-2 min-h-8 rounded-full bg-card px-3 text-[13px] font-bold text-primary shadow-sm hover:bg-card/90 sm:mt-4 sm:min-h-10 sm:px-5 sm:text-sm"
        >
          <Link href="/properties">
            Explore Properties
            <ArrowRight data-icon="inline-end" aria-hidden="true" />
          </Link>
        </Button>
      </div>

      <div className="absolute bottom-2 right-2 flex items-center gap-0.5 sm:bottom-5 sm:right-5 sm:gap-1" role="group" aria-label="Choose a promotional slide">
        {slides.map((slide, index) => (
          <button
            key={slide.src}
            type="button"
            aria-label={`Show banner ${index + 1} of ${slides.length}`}
            aria-pressed={activeSlide === index}
            onClick={() => setActiveSlide(index)}
            className="flex size-5 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-foreground sm:size-7"
          >
            <span className={`h-1.5 rounded-full bg-primary-foreground transition-all motion-reduce:transition-none ${activeSlide === index ? "w-4 opacity-100" : "w-1.5 opacity-65"}`} aria-hidden="true" />
          </button>
        ))}
      </div>
    </section>
  )
}
