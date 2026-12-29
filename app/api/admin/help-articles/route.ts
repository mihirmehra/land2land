import { NextResponse } from "next/server"
import { z } from "zod"
import { getCurrentUser } from "@/lib/auth"
import { hasAdminPermission } from "@/lib/admin-permissions"
import { getDatabase } from "@/lib/mongodb"
import { DEFAULT_HELP_ARTICLES, HELP_ROLES } from "@/lib/help-content"
import {
  ensureHelpArticleIndexes,
  HELP_ARTICLES_COLLECTION,
  loadAllHelpArticles,
  type HelpArticleDoc,
} from "@/lib/help-articles"

export const dynamic = "force-dynamic"
export const revalidate = 0

const articleFields = z.object({
  title: z.string().trim().min(3, "Enter a title of at least 3 characters.").max(140),
  summary: z.string().trim().min(3, "Enter a short summary.").max(300),
  category: z.string().trim().min(2, "Enter a category.").max(60),
  roles: z.array(z.enum(HELP_ROLES)).min(1, "Choose at least one role."),
  steps: z.array(z.string().trim().min(1).max(600)).max(30),
  faqs: z.array(z.object({ q: z.string().trim().min(1).max(300), a: z.string().trim().min(1).max(1200) })).max(20),
  related: z.array(z.string().trim().regex(/^[a-z0-9-]+$/).max(100)).max(10),
  href: z.union([z.literal(""), z.string().trim().max(200).regex(/^\/(?!\/)[^\s]*$/, "Use a path that starts with a single /.")]).optional().default(""),
  published: z.boolean(),
  order: z.number().int().min(0).max(100000).optional(),
})

const createSchema = articleFields
const updateSchema = articleFields.extend({ slug: z.string().trim().regex(/^[a-z0-9-]+$/).max(100) })

const slugify = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "guide"

async function requireAdmin() {
  const user = await getCurrentUser()
  if (!user || !hasAdminPermission(user, "help.manage")) return null
  return user
}

const validationResponse = (error: z.ZodError) =>
  NextResponse.json({ error: error.issues[0]?.message || "Check the form and try again." }, { status: 400 })

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  try {
    return NextResponse.json({ articles: await loadAllHelpArticles() })
  } catch (error) {
    console.error("Admin help articles load failed", error)
    return NextResponse.json({ error: "Help articles could not be loaded." }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const admin = await requireAdmin()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const parsed = createSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return validationResponse(parsed.error)
  try {
    const db = await getDatabase()
    await ensureHelpArticleIndexes(db)
    const collection = db.collection<HelpArticleDoc>(HELP_ARTICLES_COLLECTION)
    const base = slugify(parsed.data.title)
    const defaultSlugs = new Set(DEFAULT_HELP_ARTICLES.map((article) => article.slug))
    let slug = base
    for (let attempt = 2; defaultSlugs.has(slug) || (await collection.findOne({ slug }, { projection: { _id: 1 } })); attempt += 1) {
      slug = `${base}-${attempt}`
    }
    const now = new Date()
    const lastOrder = await collection.find({}).sort({ order: -1 }).limit(1).next()
    await collection.insertOne({
      slug,
      roles: parsed.data.roles,
      category: parsed.data.category,
      title: parsed.data.title,
      summary: parsed.data.summary,
      steps: parsed.data.steps,
      faqs: parsed.data.faqs,
      related: parsed.data.related,
      href: parsed.data.href || undefined,
      published: parsed.data.published,
      order: parsed.data.order ?? Math.max(1000, (lastOrder?.order ?? 999) + 1),
      is_custom: true,
      created_at: now,
      updated_at: now,
      updated_by: String(admin._id ?? admin.username ?? ""),
    })
    return NextResponse.json({ success: true, slug }, { status: 201 })
  } catch (error) {
    console.error("Help article create failed", error)
    return NextResponse.json({ error: "The guide could not be created." }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  const admin = await requireAdmin()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const parsed = updateSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return validationResponse(parsed.error)
  try {
    const db = await getDatabase()
    await ensureHelpArticleIndexes(db)
    const collection = db.collection<HelpArticleDoc>(HELP_ARTICLES_COLLECTION)
    const { slug, ...fields } = parsed.data
    const existing = await collection.findOne({ slug })
    const defaultArticle = DEFAULT_HELP_ARTICLES.find((article) => article.slug === slug)
    if (!existing && !defaultArticle) return NextResponse.json({ error: "Guide not found." }, { status: 404 })
    const now = new Date()
    await collection.updateOne(
      { slug },
      {
        $set: {
          roles: fields.roles,
          category: fields.category,
          title: fields.title,
          summary: fields.summary,
          steps: fields.steps,
          faqs: fields.faqs,
          related: fields.related,
          href: fields.href || undefined,
          published: fields.published,
          order: fields.order ?? existing?.order ?? defaultArticle?.order ?? 1000,
          updated_at: now,
          updated_by: String(admin._id ?? admin.username ?? ""),
        },
        $setOnInsert: { slug, is_custom: false, created_at: now },
      },
      { upsert: true },
    )
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Help article update failed", error)
    return NextResponse.json({ error: "The guide could not be saved." }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const slug = new URL(request.url).searchParams.get("slug") || ""
  if (!/^[a-z0-9-]+$/.test(slug)) return NextResponse.json({ error: "Invalid guide." }, { status: 400 })
  try {
    const db = await getDatabase()
    const result = await db.collection<HelpArticleDoc>(HELP_ARTICLES_COLLECTION).deleteOne({ slug })
    if (!result.deletedCount) {
      return NextResponse.json({ error: "Built-in guides can be unpublished but not deleted." }, { status: 400 })
    }
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("Help article delete failed", error)
    return NextResponse.json({ error: "The guide could not be removed." }, { status: 500 })
  }
}
