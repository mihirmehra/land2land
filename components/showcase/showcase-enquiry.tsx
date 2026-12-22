"use client"

import { useState } from "react"
import { Check, MessageSquareText, Share2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { VerifiedEnquiryForm } from "@/components/enquiry/verified-enquiry-form"

/** The single enquiry form for the page; the mobile bar scrolls to it instead of mounting a second copy. */
export function ShowcaseEnquiryPanel({ showcaseSlug, propertyName }: { showcaseSlug: string; propertyName: string }) {
  return (
    <section id="enquire" aria-labelledby="enquire-heading" className="scroll-mt-24 rounded-2xl border border-border bg-card p-5 shadow-sm md:p-6">
      <h2 id="enquire-heading" className="showcase-heading text-xl font-semibold">
        Interested in this property?
      </h2>
      <p className="mb-5 mt-1 text-sm leading-relaxed text-muted-foreground text-pretty">
        Verify your mobile number and the property team will contact you. Your number is never shown publicly.
      </p>
      <VerifiedEnquiryForm
        target={{ source: "digital_showcase", showcaseSlug }}
        propertyName={propertyName}
        idPrefix="showcase-enquiry"
      />
    </section>
  )
}

export function MobileEnquiryBar({ price }: { price: string }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 px-4 py-3 backdrop-blur lg:hidden">
      <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Asking price</p>
          <p className="showcase-heading truncate text-lg font-semibold text-primary">{price}</p>
        </div>
        <Button asChild className="h-11 shrink-0 px-5">
          <a href="#enquire">
            <MessageSquareText className="mr-2 size-4" aria-hidden="true" />
            Enquire now
          </a>
        </Button>
      </div>
    </div>
  )
}

export function ShareButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false)

  const share = async () => {
    const url = window.location.href
    try {
      if (navigator.share) {
        await navigator.share({ title, url })
        return
      }
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // The visitor dismissed the share sheet; nothing to do.
    }
  }

  return (
    <Button type="button" variant="outline" size="sm" onClick={() => void share()} className="h-10 gap-2">
      {copied ? <Check className="size-4" aria-hidden="true" /> : <Share2 className="size-4" aria-hidden="true" />}
      {copied ? "Link copied" : "Share"}
    </Button>
  )
}
