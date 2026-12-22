"use client"

import { useMemo, useState } from "react"
import useSWR from "swr"
import { Loader2, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { HELP_ROLES, HELP_ROLE_LABELS, type HelpArticle, type HelpFaq, type HelpRole } from "@/lib/help-content"
import { notify } from "@/lib/notify"

const ENDPOINT = "/api/admin/help-articles"

interface FormState {
  slug: string | null
  title: string
  summary: string
  category: string
  roles: HelpRole[]
  steps: string
  faqs: string
  related: string
  href: string
  published: boolean
}

const emptyForm: FormState = { slug: null, title: "", summary: "", category: "", roles: [], steps: "", faqs: "", related: "", href: "", published: true }

const fetcher = async (url: string) => {
  const response = await fetch(url, { cache: "no-store" })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || "Could not load guides.")
  return data as { articles: HelpArticle[] }
}

const faqsToText = (faqs: HelpFaq[]) => faqs.map((faq) => `${faq.q}\n${faq.a}`).join("\n\n")

function textToFaqs(text: string): HelpFaq[] {
  return text
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => {
      const [question, ...answer] = block.split("\n")
      return { q: question.trim(), a: answer.join(" ").trim() }
    })
    .filter((faq) => faq.q && faq.a)
}

const toForm = (article: HelpArticle): FormState => ({
  slug: article.slug,
  title: article.title,
  summary: article.summary,
  category: article.category,
  roles: article.roles,
  steps: article.steps.join("\n"),
  faqs: faqsToText(article.faqs),
  related: article.related.join(", "),
  href: article.href ?? "",
  published: article.published,
})

export default function HelpArticlesPage() {
  const { data, error, isLoading, mutate } = useSWR(ENDPOINT, fetcher)
  const [roleFilter, setRoleFilter] = useState<HelpRole | "all">("all")
  const [form, setForm] = useState<FormState | null>(null)
  const [saving, setSaving] = useState(false)
  const [busySlug, setBusySlug] = useState<string | null>(null)

  const articles = useMemo(
    () => (data?.articles ?? []).filter((article) => roleFilter === "all" || article.roles.includes(roleFilter)),
    [data, roleFilter],
  )

  const request = async (method: "POST" | "PATCH" | "DELETE", body?: unknown, query = "") => {
    const response = await fetch(`${ENDPOINT}${query}`, {
      method,
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    })
    const result = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(result.error || "Request failed.")
    return result
  }

  const payloadFrom = (state: FormState, published = state.published) => ({
    title: state.title,
    summary: state.summary,
    category: state.category,
    roles: state.roles,
    steps: state.steps.split("\n").map((line) => line.trim()).filter(Boolean),
    faqs: textToFaqs(state.faqs),
    related: state.related.split(",").map((slug) => slug.trim()).filter(Boolean),
    href: state.href.trim(),
    published,
  })

  const save = async () => {
    if (!form) return
    setSaving(true)
    try {
      const payload = payloadFrom(form)
      if (form.slug) await request("PATCH", { ...payload, slug: form.slug })
      else await request("POST", payload)
      await mutate()
      setForm(null)
      notify.success(form.slug ? "Guide saved" : "Guide created", { id: "help-article" })
    } catch (saveError) {
      notify.error("Could not save the guide", { id: "help-article", description: saveError instanceof Error ? saveError.message : "Please try again." })
    } finally {
      setSaving(false)
    }
  }

  const togglePublished = async (article: HelpArticle) => {
    setBusySlug(article.slug)
    try {
      await request("PATCH", { ...payloadFrom(toForm(article), !article.published), slug: article.slug })
      await mutate()
    } catch (toggleError) {
      notify.error("Could not update the guide", { id: "help-article", description: toggleError instanceof Error ? toggleError.message : "Please try again." })
    } finally {
      setBusySlug(null)
    }
  }

  const removeOrReset = async (article: HelpArticle) => {
    const message = article.isCustom ? `Delete "${article.title}"? This cannot be undone.` : `Reset "${article.title}" to its built-in version?`
    if (!window.confirm(message)) return
    setBusySlug(article.slug)
    try {
      await request("DELETE", undefined, `?slug=${encodeURIComponent(article.slug)}`)
      await mutate()
      notify.success(article.isCustom ? "Guide deleted" : "Guide reset", { id: "help-article" })
    } catch (removeError) {
      notify.error("Could not complete that action", { id: "help-article", description: removeError instanceof Error ? removeError.message : "Please try again." })
    } finally {
      setBusySlug(null)
    }
  }

  const toggleRole = (role: HelpRole, checked: boolean) =>
    setForm((current) => current && { ...current, roles: checked ? [...new Set([...current.roles, role])] : current.roles.filter((item) => item !== role) })

  return (
    <div className="mx-auto w-full max-w-5xl min-w-0 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Help Centre</h1>
          <p className="text-sm text-muted-foreground">Add, edit and publish the guides each role sees. No code changes needed.</p>
        </div>
        <Button onClick={() => setForm({ ...emptyForm })}>
          <Plus className="mr-1 h-4 w-4" aria-hidden="true" />
          New guide
        </Button>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by role">
        {(["all", ...HELP_ROLES] as const).map((role) => (
          <Button key={role} size="sm" variant={roleFilter === role ? "default" : "outline"} onClick={() => setRoleFilter(role)}>
            {role === "all" ? "All roles" : HELP_ROLE_LABELS[role]}
          </Button>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Guides ({articles.length})</CardTitle>
          <CardDescription>Built-in guides can be edited or unpublished. Reset restores the original text.</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />Loading guides</p>}
          {error && <p className="text-sm text-destructive">{error.message}</p>}
          <ul className="divide-y">
            {articles.map((article) => (
              <li key={article.slug} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <p className="break-words text-sm font-medium">{article.title}</p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="outline">{article.category}</Badge>
                    {article.roles.map((role) => <Badge key={role} variant="secondary">{HELP_ROLE_LABELS[role]}</Badge>)}
                    {article.isCustom && <Badge>Custom</Badge>}
                    {article.isOverride && <Badge variant="outline">Edited</Badge>}
                    {!article.published && <Badge variant="destructive">Hidden</Badge>}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={article.published}
                      disabled={busySlug === article.slug}
                      onCheckedChange={() => togglePublished(article)}
                      aria-label={`${article.published ? "Unpublish" : "Publish"} ${article.title}`}
                    />
                    <span className="text-xs text-muted-foreground">{article.published ? "Published" : "Hidden"}</span>
                  </div>
                  <Button size="icon" variant="outline" onClick={() => setForm(toForm(article))} aria-label={`Edit ${article.title}`}>
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  {(article.isCustom || article.isOverride) && (
                    <Button size="icon" variant="outline" disabled={busySlug === article.slug} onClick={() => removeOrReset(article)} aria-label={`${article.isCustom ? "Delete" : "Reset"} ${article.title}`}>
                      {article.isCustom ? <Trash2 className="h-4 w-4" aria-hidden="true" /> : <RotateCcw className="h-4 w-4" aria-hidden="true" />}
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Dialog open={Boolean(form)} onOpenChange={(open) => !open && setForm(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{form?.slug ? "Edit guide" : "New guide"}</DialogTitle>
            <DialogDescription>Write one step per line. Separate FAQs with a blank line: the question first, then its answer.</DialogDescription>
          </DialogHeader>
          {form && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="help-title">Title</Label>
                <Input id="help-title" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="help-summary">Summary</Label>
                <Input id="help-summary" value={form.summary} onChange={(event) => setForm({ ...form, summary: event.target.value })} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="help-category">Category</Label>
                  <Input id="help-category" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="help-href">Link to the page (optional)</Label>
                  <Input id="help-href" value={form.href} placeholder="/associate/subscription" onChange={(event) => setForm({ ...form, href: event.target.value })} />
                </div>
              </div>
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium">Visible to</legend>
                <div className="flex flex-wrap gap-4">
                  {HELP_ROLES.map((role) => (
                    <Label key={role} className="flex items-center gap-2 font-normal">
                      <Checkbox checked={form.roles.includes(role)} onCheckedChange={(checked) => toggleRole(role, checked === true)} />
                      {HELP_ROLE_LABELS[role]}
                    </Label>
                  ))}
                </div>
              </fieldset>
              <div className="space-y-1.5">
                <Label htmlFor="help-steps">Steps (one per line)</Label>
                <Textarea id="help-steps" rows={6} value={form.steps} onChange={(event) => setForm({ ...form, steps: event.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="help-faqs">FAQs</Label>
                <Textarea id="help-faqs" rows={5} value={form.faqs} onChange={(event) => setForm({ ...form, faqs: event.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="help-related">Related guide slugs (comma separated)</Label>
                <Input id="help-related" value={form.related} onChange={(event) => setForm({ ...form, related: event.target.value })} />
              </div>
              <Label className="flex items-center gap-2 font-normal">
                <Switch checked={form.published} onCheckedChange={(checked) => setForm({ ...form, published: checked })} />
                Published
              </Label>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setForm(null)}>Cancel</Button>
            <Button onClick={save} disabled={saving}>
              {saving && <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden="true" />}
              Save guide
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
