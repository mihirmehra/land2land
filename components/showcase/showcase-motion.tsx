"use client"

import type React from "react"
import { useEffect, useRef } from "react"

/**
 * Staggered entrance for `[data-hero]` and scroll reveals for `[data-reveal]`.
 * Content is fully visible without JavaScript and when reduced motion is requested.
 */
export function ShowcaseMotion({ children, className }: { children: React.ReactNode; className?: string }) {
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let revert: (() => void) | undefined
    let cancelled = false

    void (async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")])
      if (cancelled || !root.current) return
      gsap.registerPlugin(ScrollTrigger)

      const context = gsap.context(() => {
        gsap.from("[data-hero]", { y: 28, opacity: 0, duration: 0.9, ease: "power3.out", stagger: 0.12 })
        ScrollTrigger.batch("[data-reveal]", {
          start: "top 88%",
          once: true,
          onEnter: (items) =>
            gsap.fromTo(
              items,
              { y: 32, opacity: 0 },
              { y: 0, opacity: 1, duration: 0.8, ease: "power3.out", stagger: 0.1, overwrite: true },
            ),
        })
        gsap.set("[data-reveal]", { opacity: 0 })
      }, root)
      revert = () => context.revert()
    })()

    return () => {
      cancelled = true
      revert?.()
    }
  }, [])

  return (
    <div ref={root} className={className}>
      {children}
    </div>
  )
}
