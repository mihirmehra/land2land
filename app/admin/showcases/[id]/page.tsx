import Image from "next/image"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, ExternalLink } from "lucide-react"
import { ObjectId } from "mongodb"
import { getCurrentUser } from "@/lib/auth"
import { getDatabase } from "@/lib/mongodb"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import ShowcaseInternalNoteForm from "@/components/admin/showcase-internal-note-form"

type Props = { params: Promise<{ id: string }> }
export const dynamic = "force-dynamic"

export default async function AdminShowcaseDetailPage({ params }: Props) {
  const admin = await getCurrentUser()
  if (!admin || admin.user_type !== "admin") notFound()
  const { id } = await params
  if (!ObjectId.isValid(id)) notFound()
  const db = await getDatabase()
  const showcase = await db.collection<any>("digital_showcases").findOne({ _id: new ObjectId(id) })
  if (!showcase) notFound()
  const [listing, associate, subscription] = await Promise.all([
    db.collection("listings").findOne({ _id: showcase.listing_id }),
    db.collection("users").findOne({ _id: showcase.agent_id }, { projection: { username: 1, display_name: 1, name: 1, email: 1, phone_number: 1, profile_picture: 1 } }),
    db.collection("agent_subscriptions").findOne({ _id: showcase.subscription_id }, { projection: { plan_name: 1, plan_code: 1, showcase_credits_granted: 1, showcase_credits_used: 1, showcase_credits_reserved: 1 } }),
  ])
  const associateName = associate?.display_name || associate?.name || associate?.username || "Associate unavailable"
  const propertyName = listing?.property_name || "Listing unavailable"
  const timeline = Array.isArray(showcase.review_history) ? [...showcase.review_history].reverse() : []
  const notes = Array.isArray(showcase.admin_notes) ? [...showcase.admin_notes].reverse() : []
  const isPublic = showcase.status === "published" || showcase.status === "active"

  return <main className="mx-auto flex max-w-6xl flex-col gap-6 p-4 md:p-8">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><Button asChild variant="ghost" size="sm"><Link href="/admin/showcases"><ArrowLeft className="size-4" />Back to showcases</Link></Button><h1 className="mt-2 font-sans text-2xl font-semibold">{showcase.title_override || propertyName}</h1><div className="mt-2 flex items-center gap-2"><Badge>{String(showcase.status).replaceAll("_", " ")}</Badge><span className="text-xs text-muted-foreground">Showcase {String(showcase._id)}</span></div></div>{isPublic ? <Button asChild><Link href={`/showcase/${showcase.slug}`} target="_blank">Open public preview<ExternalLink className="size-4" /></Link></Button> : <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">Protected admin preview · not public</p>}</div>
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
      <section className="flex flex-col gap-5 rounded-xl border border-border bg-card p-4 md:p-6"><h2 className="font-sans text-lg font-semibold">Listing preview</h2>{listing?.main_thumbnail && <Image src={listing.main_thumbnail} alt={propertyName} width={1200} height={680} className="max-h-[420px] w-full rounded-lg object-cover" unoptimized />}<h3 className="text-xl font-semibold">{propertyName}</h3><p className="text-sm text-muted-foreground">{[listing?.neighborhood, listing?.city, listing?.state].filter(Boolean).join(", ")}</p><dl className="grid gap-3 sm:grid-cols-2">{[["Property ID", showcase.listing_id], ["Property status", listing?.status || "unknown"], ["Moderation", listing?.review_status || "unknown"], ["Category", listing?.property_type || "—"], ["Area", [listing?.area_value, listing?.area_unit].filter(Boolean).join(" ") || "—"], ["Price", listing?.lowest_price ? `₹${Number(listing.lowest_price).toLocaleString("en-IN")}` : "Not provided"]].map(([label, value]) => <div key={String(label)} className="border-b border-border py-2"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 text-sm font-medium">{String(value)}</dd></div>)}</dl><p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{showcase.description_override || listing?.about_project || listing?.meta_description || "No description available."}</p>{Array.isArray(listing?.multiple_images) && listing.multiple_images.length > 0 && <div className="grid grid-cols-2 gap-3 md:grid-cols-3">{listing.multiple_images.slice(0, 6).map((image: string, index: number) => <Image key={`${image}-${index}`} src={image} alt={`${propertyName} gallery image ${index + 1}`} width={480} height={320} className="h-32 w-full rounded-lg object-cover" unoptimized />)}</div>}</section>
      <aside className="flex flex-col gap-5">
        <section className="rounded-xl border border-border bg-card p-5"><h2 className="font-semibold">Associate</h2><p className="mt-2 font-medium">{associateName}</p><p className="text-sm text-muted-foreground">{associate?.email || ""}</p><p className="text-sm text-muted-foreground">{associate?.phone_number || ""}</p><p className="mt-3 text-xs text-muted-foreground">ID {String(showcase.agent_id)}</p><p className="mt-2 text-sm">{subscription?.plan_name || subscription?.plan_code || "No plan"}</p><p className="text-xs text-muted-foreground">Credits: {Number(subscription?.showcase_credits_used || 0)} used · {Number(subscription?.showcase_credits_reserved || 0)} reserved · {Number(subscription?.showcase_credits_granted || 0)} granted</p></section>
        <section className="rounded-xl border border-border bg-card p-5"><h2 className="font-semibold">Showcase details</h2><dl className="mt-3 flex flex-col gap-2 text-sm">{[["Slug", showcase.slug], ["Public URL", `https://land2land.com/showcase/${showcase.slug}`], ["Created", showcase.created_at], ["Submitted", showcase.submitted_at], ["Reviewed", showcase.reviewed_at], ["Published", showcase.published_at], ["Credit reserved", showcase.credit_reserved ? "Yes" : "No"]].map(([label, value]) => <div key={String(label)} className="border-b border-border pb-2"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 break-all">{value ? value instanceof Date ? value.toLocaleString() : String(value) : "—"}</dd></div>)}</dl></section>
      </aside>
    </div>
    <div className="grid gap-6 lg:grid-cols-2"><section className="rounded-xl border border-border bg-card p-5"><h2 className="font-semibold">Review timeline</h2>{timeline.length ? <ol className="mt-3 flex flex-col gap-3">{timeline.map((event: any, index: number) => <li key={`${event.status}-${index}`} className="border-l-2 border-primary/30 pl-3"><p className="text-sm font-medium">{String(event.status).replaceAll("_", " ")}</p>{event.note && <p className="mt-1 text-sm text-muted-foreground">{event.note}</p>}<p className="mt-1 text-xs text-muted-foreground">{event.actor_id ? `Actor ${String(event.actor_id)} · ` : ""}{event.created_at ? new Date(event.created_at).toLocaleString() : ""}</p></li>)}</ol> : <p className="mt-3 text-sm text-muted-foreground">No review events recorded.</p>}</section><section className="rounded-xl border border-border bg-card p-5"><h2 className="font-semibold">Internal admin notes</h2><ShowcaseInternalNoteForm showcaseId={id} />{notes.length ? <ul className="mt-4 flex flex-col gap-3">{notes.map((note: any, index: number) => <li key={`${note.created_at}-${index}`} className="rounded-lg bg-muted/50 p-3"><p className="whitespace-pre-line text-sm">{note.note}</p><p className="mt-2 text-xs text-muted-foreground">Admin {String(note.author_id)} · {note.created_at ? new Date(note.created_at).toLocaleString() : ""}</p></li>)}</ul> : <p className="mt-3 text-sm text-muted-foreground">No internal notes.</p>}</section></div>
  </main>
}
