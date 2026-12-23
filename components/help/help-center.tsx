"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { ArrowLeft, ArrowRight, BookOpen, LifeBuoy, Search } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  HELP_DASHBOARD_HREF,
  HELP_ROLE_LABELS,
  HELP_SUPPORT_HREF,
  searchHelpArticles,
  type HelpArticle,
  type HelpRole,
} from "@/lib/help-content"

interface HelpCenterProps {
  role: HelpRole
  articles: HelpArticle[]
}

export default function HelpCenter({ role, articles }: HelpCenterProps) {
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState<string | null>(null)

  const categories = useMemo(() => {
    const counts = new Map<string, number>()
    for (const article of articles) counts.set(article.category, (counts.get(article.category) ?? 0) + 1)
    return [...counts.entries()].map(([name, count]) => ({ name, count }))
  }, [articles])

  const results = useMemo(() => {
    const inCategory = category ? articles.filter((article) => article.category === category) : articles
    return searchHelpArticles(inCategory, query)
  }, [articles, category, query])

  return (
    <div className="mx-auto w-full max-w-4xl min-w-0 space-y-6">
      <div className="space-y-3">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href={HELP_DASHBOARD_HREF[role]}>
            <ArrowLeft className="mr-1 h-4 w-4" aria-hidden="true" />
            Back to dashboard
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-balance">Help Centre</h1>
          <p className="text-sm text-muted-foreground">Guides for {HELP_ROLE_LABELS[role].toLowerCase()}. Search, or pick a topic.</p>
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search guides, for example invoice or showcase"
            aria-label="Search help guides"
            className="h-11 pl-9"
          />
        </div>
      </div>

      <section aria-labelledby="help-topics" className="space-y-3">
        <h2 id="help-topics" className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Topics</h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {categories.map(({ name, count }) => {
            const active = category === name
            return (
              <button
                key={name}
                type="button"
                aria-pressed={active}
                onClick={() => setCategory(active ? null : name)}
                className={`min-w-0 rounded-lg border p-3 text-left transition-colors hover:bg-muted ${active ? "border-primary bg-primary/5" : "bg-card"}`}
              >
                <BookOpen className="mb-2 h-4 w-4 text-primary" aria-hidden="true" />
                <p className="truncate text-sm font-medium">{name}</p>
                <p className="text-xs text-muted-foreground">{count} {count === 1 ? "guide" : "guides"}</p>
              </button>
            )
          })}
        </div>
      </section>

      <section aria-labelledby="help-guides" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="help-guides" className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            {category ?? "All guides"} ({results.length})
          </h2>
          {(category || query) && (
            <Button variant="ghost" size="sm" onClick={() => { setCategory(null); setQuery("") }}>Clear</Button>
          )}
        </div>
        {results.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-muted-foreground">
              No guides match your search. Try different words, or contact support below.
            </CardContent>
          </Card>
        ) : (
          <ul className="space-y-2">
            {results.map((article) => (
              <li key={article.slug}>
                <Link
                  href={`/help/${article.slug}`}
                  className="flex min-w-0 items-center justify-between gap-3 rounded-lg border bg-card p-4 transition-colors hover:bg-muted"
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">{article.title}</span>
                    <span className="block text-sm text-muted-foreground">{article.summary}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <LifeBuoy className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <p className="text-sm font-medium">Still need help?</p>
              <p className="text-sm text-muted-foreground">Our team is happy to help with anything not covered here.</p>
            </div>
          </div>
          <Button asChild>
            <Link href={HELP_SUPPORT_HREF[role]}>Contact support</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
