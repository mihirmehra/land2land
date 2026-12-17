import Link from "next/link"
import { ArrowRight, BookOpenText } from "lucide-react"

export function GuideArticleCard({
  stateSlug,
  slug,
  title,
  description,
}: {
  stateSlug: string
  slug: string
  title: string
  description: string
}) {
  return (
    <Link
      href={`/guides/${stateSlug}/${slug}`}
      className="group flex h-full flex-col rounded-2xl border border-border bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:p-6"
    >
      <span className="mb-5 flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <BookOpenText aria-hidden="true" size={21} />
      </span>
      <span className="text-lg font-semibold text-foreground">{title}</span>
      <span className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{description}</span>
      <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-primary">
        Read article <ArrowRight aria-hidden="true" size={16} className="transition-transform group-hover:translate-x-1" />
      </span>
    </Link>
  )
}
