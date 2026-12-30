"use client"

import { Fragment, useCallback, useEffect, useState } from "react"
import { Loader2, ScrollText } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

interface AuditEntry {
  id: string
  actor_id: string
  actor_name: string | null
  action: string
  entity_type: string
  entity_id: string
  reason: string
  before: unknown
  after: unknown
  correlation_id: string | null
  created_at: string
}

export default function AdminAuditLogsPage() {
  const [entries, setEntries] = useState<AuditEntry[]>([])
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [action, setAction] = useState("")
  const [entityType, setEntityType] = useState("")
  const [expanded, setExpanded] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const params = new URLSearchParams({ page: String(page), limit: "25" })
      if (action.trim()) params.set("action", action.trim())
      if (entityType.trim()) params.set("entity_type", entityType.trim())
      const res = await fetch(`/api/admin/audit-logs?${params}`)
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || "Could not load the audit log.")
        setEntries([])
        return
      }
      setEntries(data.entries)
      setHasMore(data.hasMore)
    } catch {
      setError("Network error. Try again.")
    } finally {
      setLoading(false)
    }
  }, [page, action, entityType])

  useEffect(() => {
    load()
  }, [load])

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
          <ScrollText className="h-5 w-5 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-foreground">Audit Log</h1>
          <p className="text-sm text-muted-foreground">Who changed what, and why. Sensitive values are redacted.</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <Input
          className="w-56"
          placeholder="Action, e.g. lead.assigned"
          value={action}
          onChange={(event) => {
            setPage(1)
            setAction(event.target.value)
          }}
          aria-label="Filter by action"
        />
        <Input
          className="w-56"
          placeholder="Entity, e.g. listing"
          value={entityType}
          onChange={(event) => {
            setPage(1)
            setEntityType(event.target.value)
          }}
          aria-label="Filter by entity type"
        />
      </div>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-medium">When</th>
              <th className="px-4 py-3 font-medium">Admin</th>
              <th className="px-4 py-3 font-medium">Action</th>
              <th className="px-4 py-3 font-medium">Record</th>
              <th className="px-4 py-3 font-medium">Reason</th>
              <th className="px-4 py-3 font-medium">
                <span className="sr-only">Details</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center">
                  <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />
                </td>
              </tr>
            ) : entries.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">
                  No audit entries match.
                </td>
              </tr>
            ) : (
              entries.map((entry) => (
                <Fragment key={entry.id}>
                  <tr className="border-b border-border last:border-0">
                    <td className="whitespace-nowrap px-4 py-3">{new Date(entry.created_at).toLocaleString()}</td>
                    <td className="px-4 py-3">{entry.actor_name || "Unknown"}</td>
                    <td className="px-4 py-3 font-mono text-xs">{entry.action}</td>
                    <td className="px-4 py-3">
                      <span className="text-muted-foreground">{entry.entity_type}</span>{" "}
                      <span className="font-mono text-xs">{entry.entity_id.slice(-8)}</span>
                    </td>
                    <td className="max-w-xs truncate px-4 py-3">{entry.reason || "-"}</td>
                    <td className="px-4 py-3">
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-expanded={expanded === entry.id}
                        onClick={() => setExpanded(expanded === entry.id ? null : entry.id)}
                      >
                        {expanded === entry.id ? "Hide" : "View"}
                      </Button>
                    </td>
                  </tr>
                  {expanded === entry.id && (
                    <tr className="border-b border-border bg-muted/40">
                      <td colSpan={6} className="px-4 py-3">
                        <pre className="overflow-auto whitespace-pre-wrap text-xs">
                          {JSON.stringify(
                            { before: entry.before, after: entry.after, correlation_id: entry.correlation_id },
                            null,
                            2,
                          )}
                        </pre>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between">
        <Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>
          Previous
        </Button>
        <span className="text-sm text-muted-foreground">Page {page}</span>
        <Button variant="outline" size="sm" disabled={!hasMore || loading} onClick={() => setPage((p) => p + 1)}>
          Next
        </Button>
      </div>
    </div>
  )
}
