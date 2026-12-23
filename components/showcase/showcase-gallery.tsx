"use client"

import type React from "react"
import { useCallback, useEffect, useRef, useState } from "react"
import Image from "next/image"
import { ChevronLeft, ChevronRight, Expand } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

interface ShowcaseGalleryProps {
  images: string[]
  title: string
  children?: React.ReactNode
}

/** Hero gallery: crossfading main image, thumbnail strip, swipe, keyboard and a full-screen lightbox. */
export function ShowcaseGallery({ images, title, children }: ShowcaseGalleryProps) {
  const [index, setIndex] = useState(0)
  const [lightbox, setLightbox] = useState(false)
  const frame = useRef<HTMLDivElement>(null)
  const touchStart = useRef<number | null>(null)
  const count = images.length

  const go = useCallback((next: number) => setIndex(((next % count) + count) % count), [count])

  useEffect(() => {
    if (index === 0 || !frame.current || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let cancelled = false
    void import("gsap").then(({ gsap }) => {
      if (cancelled || !frame.current) return
      gsap.fromTo(frame.current, { opacity: 0.35, scale: 1.03 }, { opacity: 1, scale: 1, duration: 0.7, ease: "power2.out" })
    })
    return () => {
      cancelled = true
    }
  }, [index])

  useEffect(() => {
    if (!lightbox) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") go(index + 1)
      if (event.key === "ArrowLeft") go(index - 1)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [lightbox, index, go])

  if (count === 0) {
    return (
      <div className="flex aspect-[4/3] items-center justify-center rounded-2xl bg-muted text-sm text-muted-foreground md:aspect-[16/8]">
        Property images are not available yet
      </div>
    )
  }

  const onTouchEnd = (event: React.TouchEvent) => {
    if (touchStart.current === null || count < 2) return
    const delta = event.changedTouches[0].clientX - touchStart.current
    if (Math.abs(delta) > 48) go(index + (delta < 0 ? 1 : -1))
    touchStart.current = null
  }

  return (
    <div className="flex flex-col gap-3">
      <div
        className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-muted md:aspect-[16/8]"
        onTouchStart={(event) => {
          touchStart.current = event.touches[0].clientX
        }}
        onTouchEnd={onTouchEnd}
      >
        <div ref={frame} className="absolute inset-0">
          <Image
            key={images[index]}
            src={images[index] || "/placeholder.svg"}
            alt={`${title} - photo ${index + 1} of ${count}`}
            fill
            sizes="(min-width: 1280px) 1200px, 100vw"
            priority={index === 0}
            className="object-cover"
            unoptimized
          />
        </div>
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
        {children && <div className="absolute inset-x-0 bottom-0 p-5 text-white md:p-9">{children}</div>}

        <button
          type="button"
          onClick={() => setLightbox(true)}
          aria-label="View photos full screen"
          className="absolute right-3 top-3 flex size-10 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur transition hover:bg-black/65 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <Expand className="size-4" aria-hidden="true" />
        </button>
        {count > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(index - 1)}
              aria-label="Previous photo"
              className="absolute left-3 top-1/2 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur transition hover:bg-black/65 md:flex"
            >
              <ChevronLeft className="size-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => go(index + 1)}
              aria-label="Next photo"
              className="absolute right-3 top-1/2 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur transition hover:bg-black/65 md:flex"
            >
              <ChevronRight className="size-5" aria-hidden="true" />
            </button>
            <p className="absolute right-3 bottom-3 rounded-full bg-black/45 px-3 py-1 text-xs font-medium text-white backdrop-blur" aria-live="polite">
              {index + 1} / {count}
            </p>
          </>
        )}
      </div>

      {count > 1 && (
        <div className="showcase-thumbs flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Property photos">
          {images.map((image, position) => (
            <button
              key={image}
              type="button"
              role="tab"
              aria-selected={position === index}
              aria-label={`Show photo ${position + 1}`}
              onClick={() => go(position)}
              className={cn(
                "relative h-16 w-24 shrink-0 overflow-hidden rounded-lg border-2 transition md:h-20 md:w-32",
                position === index ? "border-primary" : "border-transparent opacity-70 hover:opacity-100",
              )}
            >
              <Image src={image || "/placeholder.svg"} alt="" fill sizes="128px" className="object-cover" unoptimized />
            </button>
          ))}
        </div>
      )}

      <Dialog open={lightbox} onOpenChange={setLightbox}>
        <DialogContent className="max-w-[min(96vw,1200px)] gap-3 border-0 bg-black p-3 text-white sm:max-w-[min(96vw,1200px)]">
          <DialogTitle className="sr-only">{title} photo gallery</DialogTitle>
          <DialogDescription className="sr-only">Use the arrow keys or buttons to browse photos.</DialogDescription>
          <div className="relative h-[70vh] w-full" onTouchStart={(event) => (touchStart.current = event.touches[0].clientX)} onTouchEnd={onTouchEnd}>
            <Image
              src={images[index] || "/placeholder.svg"}
              alt={`${title} - photo ${index + 1} of ${count}`}
              fill
              sizes="96vw"
              className="object-contain"
              unoptimized
            />
          </div>
          {count > 1 && (
            <div className="flex items-center justify-between px-1">
              <button type="button" onClick={() => go(index - 1)} aria-label="Previous photo" className="flex size-10 items-center justify-center rounded-full bg-white/15 hover:bg-white/25">
                <ChevronLeft className="size-5" aria-hidden="true" />
              </button>
              <span className="text-sm">
                {index + 1} / {count}
              </span>
              <button type="button" onClick={() => go(index + 1)} aria-label="Next photo" className="flex size-10 items-center justify-center rounded-full bg-white/15 hover:bg-white/25">
                <ChevronRight className="size-5" aria-hidden="true" />
              </button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
