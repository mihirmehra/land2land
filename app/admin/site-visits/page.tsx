import AdminSiteVisits from "@/components/site-visits/admin-site-visits"

export default function AdminSiteVisitsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-balance">Site Visit Requests</h1>
        <p className="text-sm text-muted-foreground">
          New requests wait here first. Approve one to send it to the property&apos;s associate, or decline it.
        </p>
      </div>
      <AdminSiteVisits />
    </div>
  )
}
