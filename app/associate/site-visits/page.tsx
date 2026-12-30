import VisitsList from "@/components/site-visits/visits-list"

export const metadata = { title: "Site Visits" }

export default function AssociateSiteVisitsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-balance">Site Visits</h1>
        <p className="text-sm text-muted-foreground">
          Confirm visit requests for your listings or propose another time.
        </p>
      </div>
      <VisitsList role="associate" />
    </div>
  )
}
