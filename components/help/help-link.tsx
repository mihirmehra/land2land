import Link from "next/link"
import { CircleHelp } from "lucide-react"

interface HelpLinkProps {
  slug: string
  label?: string
}

export default function HelpLink({ slug, label = "Help" }: HelpLinkProps) {
  return (
    <Link
      href={`/help/${slug}`}
      className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      aria-label={`${label}: open the related guide`}
    >
      <CircleHelp className="h-4 w-4" aria-hidden="true" />
      <span>{label}</span>
    </Link>
  )
}
