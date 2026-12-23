import type { Db } from "mongodb"
import { DEFAULT_HELP_ARTICLES, HELP_ROLES, helpArticleVisibleTo, type HelpArticle, type HelpRole } from "@/lib/help-content"
import { getDatabase } from "@/lib/mongodb"

export const HELP_ARTICLES_COLLECTION = "help_articles"

export interface HelpArticleDoc {
  slug: string
  roles: HelpRole[]
  category: string
  title: string
  summary: string
  steps: string[]
  faqs: { q: string; a: string }[]
  related: string[]
  href?: string
  published: boolean
  order: number
  is_custom: boolean
  created_at: Date
  updated_at: Date
  updated_by?: string
}

let indexesReady: Promise<void> | null = null

export function ensureHelpArticleIndexes(db: Db) {
  if (!indexesReady) {
    indexesReady = db
      .collection(HELP_ARTICLES_COLLECTION)
      .createIndex({ slug: 1 }, { unique: true, name: "help_article_slug_unique" })
      .then(() => undefined)
      .catch((error) => {
        indexesReady = null
        throw error
      })
  }
  return indexesReady
}

function fromDoc(doc: HelpArticleDoc, isOverride: boolean): HelpArticle {
  return {
    slug: doc.slug,
    roles: doc.roles.filter((role) => HELP_ROLES.includes(role)),
    category: doc.category,
    title: doc.title,
    summary: doc.summary,
    steps: doc.steps ?? [],
    faqs: doc.faqs ?? [],
    related: doc.related ?? [],
    href: doc.href || undefined,
    published: doc.published !== false,
    order: typeof doc.order === "number" ? doc.order : 1000,
    isCustom: doc.is_custom === true,
    isOverride,
    updatedAt: doc.updated_at ? new Date(doc.updated_at).toISOString() : undefined,
  }
}

export function mergeHelpArticles(docs: HelpArticleDoc[]): HelpArticle[] {
  const bySlug = new Map<string, HelpArticle>(DEFAULT_HELP_ARTICLES.map((article) => [article.slug, article]))
  for (const doc of docs) {
    const isDefault = bySlug.has(doc.slug) && !doc.is_custom
    bySlug.set(doc.slug, fromDoc(doc, isDefault))
  }
  return [...bySlug.values()].sort((left, right) => left.order - right.order || left.title.localeCompare(right.title))
}

export async function loadAllHelpArticles(): Promise<HelpArticle[]> {
  try {
    const db = await getDatabase()
    const docs = await db.collection<HelpArticleDoc>(HELP_ARTICLES_COLLECTION).find({}).limit(1000).toArray()
    return mergeHelpArticles(docs)
  } catch (error) {
    console.error("Help articles could not be loaded from the database; using defaults", error)
    return mergeHelpArticles([])
  }
}

export async function loadHelpArticlesForRole(role: HelpRole): Promise<HelpArticle[]> {
  const articles = await loadAllHelpArticles()
  return articles.filter((article) => helpArticleVisibleTo(article, role))
}
