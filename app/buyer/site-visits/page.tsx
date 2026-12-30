import VisitsList from "@/components/site-visits/visits-list"

export const metadata = { title: "My Site Visits" }

export default function BuyerSiteVisitsPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-balance">My Site Visits</h1>
        <p className="text-sm text-muted-foreground">Track your visit requests and confirm times proposed by associates.</p>
      </div>
      <VisitsList role="buyer" />
    </div>
  )
}
