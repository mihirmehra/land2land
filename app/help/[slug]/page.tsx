import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { ArrowLeft, ExternalLink } from "lucide-react"
import { getCurrentUser } from "@/lib/auth"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { HELP_SUPPORT_HREF, resolveHelpRole } from "@/lib/help-content"
import { loadHelpArticlesForRole } from "@/lib/help-articles"

export const dynamic = "force-dynamic"

export default async function HelpArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const user = await getCurrentUser()
  const role = resolveHelpRole(user?.user_type)
  if (!role) redirect("/auth/login")

  const articles = await loadHelpArticlesForRole(role)
  const article = articles.find((item) => item.slug === slug)
  if (!article) notFound()

  const related = article.related
    .map((relatedSlug) => articles.find((item) => item.slug === relatedSlug))
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
  const sameCategory = articles.filter((item) => item.category === article.category && item.slug !== article.slug)
  const relatedGuides = related.length ? related : sameCategory.slice(0, 3)

  return (
    <article className="mx-auto w-full max-w-3xl min-w-0 space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href="/help">
          <ArrowLeft className="mr-1 h-4 w-4" aria-hidden="true" />
          All guides
        </Link>
      </Button>

      <header className="space-y-2">
        <Badge variant="secondary">{article.category}</Badge>
        <h1 className="text-2xl font-bold text-balance">{article.title}</h1>
        <p className="text-muted-foreground text-pretty">{article.summary}</p>
        {article.href && (
          <Button asChild variant="outline" size="sm">
            <Link href={article.href}>
              Open this page
              <ExternalLink className="ml-1 h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Button>
        )}
      </header>

      {article.steps.length > 0 && (
        <section aria-labelledby="help-steps" className="space-y-3">
          <h2 id="help-steps" className="text-lg font-semibold">Steps</h2>
          <ol className="space-y-3">
            {article.steps.map((step, index) => (
              <li key={`${index}-${step.slice(0, 16)}`} className="flex min-w-0 gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                  {index + 1}
                </span>
                <p className="min-w-0 pt-0.5 text-sm leading-relaxed text-pretty">{step}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {article.faqs.length > 0 && (
        <section aria-labelledby="help-faqs" className="space-y-2">
          <h2 id="help-faqs" className="text-lg font-semibold">Frequently asked questions</h2>
          <Accordion type="single" collapsible className="rounded-lg border bg-card px-4">
            {article.faqs.map((faq, index) => (
              <AccordionItem key={faq.q} value={`faq-${index}`}>
                <AccordionTrigger className="text-left text-sm">{faq.q}</AccordionTrigger>
                <AccordionContent className="text-sm text-muted-foreground">{faq.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
      )}

      {relatedGuides.length > 0 && (
        <section aria-labelledby="help-related" className="space-y-2">
          <h2 id="help-related" className="text-lg font-semibold">Related guides</h2>
          <ul className="space-y-2">
            {relatedGuides.map((item) => (
              <li key={item.slug}>
                <Link href={`/help/${item.slug}`} className="block rounded-lg border bg-card p-3 text-sm font-medium transition-colors hover:bg-muted">
                  {item.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">Did this not answer your question?</p>
          <Button asChild>
            <Link href={HELP_SUPPORT_HREF[role]}>Contact support</Link>
          </Button>
        </CardContent>
      </Card>
    </article>
  )
}
