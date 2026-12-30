"use client"

import { useEffect, useState, useCallback } from "react"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import { 
  Search, 
  Phone, 
  Mail, 
  MessageSquare, 
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  StickyNote,
  Building2,
  Users,
  TrendingUp,
  Clock,
  CheckCircle2,
  CalendarClock,
  AlertTriangle,
} from "lucide-react"
import type { Lead, LeadStatus, LeadPriority } from "@/lib/models"
import {
  CONTACT_OUTCOMES,
  CONTACT_OUTCOME_LABELS,
  getFollowUpBucket,
  type ContactOutcome,
} from "@/lib/lead-followups"

interface LeadWithId extends Lead {
  _id: string
}

interface LeadsResponse {
  leads: LeadWithId[]
  pagination: {
    page: number
    limit: number
    total: number
    pages: number
  }
  stats: {
    total: number
    new: number
    contacted: number
    qualified: number
    converted: number
    lost: number
    assigned_to_me: number
    from_my_properties: number
    overdue: number
    today: number
    upcoming: number
  }
}

type FollowUpTab = "all" | "overdue" | "today" | "upcoming"

function toLocalInputValue(date: Date): string {
  const offsetMs = date.getTimezoneOffset() * 60000
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16)
}

const STATUS_COLORS: Record<LeadStatus, string> = {
  new: "bg-blue-100 text-blue-700 border-blue-200",
  contacted: "bg-yellow-100 text-yellow-700 border-yellow-200",
  qualified: "bg-purple-100 text-purple-700 border-purple-200",
  converted: "bg-green-100 text-green-700 border-green-200",
  lost: "bg-gray-100 text-gray-500 border-gray-200",
}

const PRIORITY_COLORS: Record<LeadPriority, string> = {
  low: "bg-gray-100 text-gray-600",
  medium: "bg-blue-100 text-blue-600",
  high: "bg-orange-100 text-orange-600",
  urgent: "bg-red-100 text-red-600",
}

export default function AssociateLeadsList() {
  const [leads, setLeads] = useState<LeadWithId[]>([])
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ total: 0, pages: 1 })
  const [stats, setStats] = useState<LeadsResponse["stats"] | null>(null)
  
  // Filters
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [filterType, setFilterType] = useState<string>("all")
  
  // Dialogs
  const [selectedLead, setSelectedLead] = useState<LeadWithId | null>(null)
  const [showNotesDialog, setShowNotesDialog] = useState(false)
  const [showDetailDialog, setShowDetailDialog] = useState(false)
  const [newNote, setNewNote] = useState("")
  const [actionLoading, setActionLoading] = useState(false)

  // Follow-up scheduling
  const [followUpTab, setFollowUpTab] = useState<FollowUpTab>("all")
  const [followUpLead, setFollowUpLead] = useState<LeadWithId | null>(null)
  const [followUpDate, setFollowUpDate] = useState("")
  const [followUpOutcome, setFollowUpOutcome] = useState<ContactOutcome | "none">("none")
  const [followUpNote, setFollowUpNote] = useState("")
  const [followUpError, setFollowUpError] = useState<string | null>(null)

  const fetchLeads = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: "15",
      })
      
      if (search) params.set("search", search)
      if (statusFilter !== "all") params.set("status", statusFilter)
      if (filterType !== "all") params.set("filter_type", filterType)
      if (followUpTab !== "all") params.set("follow_up", followUpTab)
      
      const response = await fetch(`/api/associate/leads?${params}`)
      if (response.ok) {
        const data: LeadsResponse = await response.json()
        setLeads(data.leads)
        setPagination({ total: data.pagination.total, pages: data.pagination.pages })
        setStats(data.stats)
      }
    } catch (error) {
      console.error("Failed to fetch leads:", error)
    } finally {
      setLoading(false)
    }
  }, [page, search, statusFilter, filterType, followUpTab])

  useEffect(() => {
    fetchLeads()
  }, [fetchLeads])

  const handleStatusChange = async (leadId: string, newStatus: LeadStatus) => {
    try {
      const response = await fetch(`/api/associate/leads/${leadId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          status: newStatus,
          last_contacted_at: newStatus === "contacted" ? new Date().toISOString() : undefined,
        }),
      })
      
      if (response.ok) {
        fetchLeads()
      }
    } catch (error) {
      console.error("Failed to update status:", error)
    }
  }

  const handleAddNote = async () => {
    if (!selectedLead || !newNote.trim()) return
    
    setActionLoading(true)
    try {
      const response = await fetch(`/api/admin/leads/${selectedLead._id}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: newNote }),
      })
      
      if (response.ok) {
        setNewNote("")
        const leadResponse = await fetch(`/api/associate/leads/${selectedLead._id}`)
        if (leadResponse.ok) {
          const updatedLead = await leadResponse.json()
          setSelectedLead(updatedLead)
        }
      }
    } catch (error) {
      console.error("Failed to add note:", error)
    } finally {
      setActionLoading(false)
    }
  }

  const openFollowUp = (lead: LeadWithId) => {
    setFollowUpLead(lead)
    setFollowUpDate(lead.next_follow_up ? toLocalInputValue(new Date(lead.next_follow_up)) : "")
    setFollowUpOutcome("none")
    setFollowUpNote("")
    setFollowUpError(null)
  }

  const handleSaveFollowUp = async () => {
    if (!followUpLead) return
    const payload: Record<string, unknown> = {}
    if (followUpDate) {
      const due = new Date(followUpDate)
      if (Number.isNaN(due.getTime())) {
        setFollowUpError("Enter a valid follow-up date")
        return
      }
      payload.next_follow_up = due.toISOString()
    }
    if (followUpOutcome !== "none") payload.contact_outcome = followUpOutcome
    if (followUpNote.trim()) payload.follow_up_note = followUpNote.trim()
    if (Object.keys(payload).length === 0) {
      setFollowUpError("Set a follow-up date, an outcome or a note")
      return
    }

    setActionLoading(true)
    setFollowUpError(null)
    try {
      const response = await fetch(`/api/associate/leads/${followUpLead._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      if (response.ok) {
        setFollowUpLead(null)
        fetchLeads()
      } else {
        const data = await response.json().catch(() => null)
        setFollowUpError(data?.error || "Could not save the follow-up")
      }
    } catch {
      setFollowUpError("Could not save the follow-up")
    } finally {
      setActionLoading(false)
    }
  }

  const clearFollowUp = async () => {
    if (!followUpLead) return
    setActionLoading(true)
    setFollowUpError(null)
    try {
      const response = await fetch(`/api/associate/leads/${followUpLead._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ next_follow_up: null }),
      })
      if (response.ok) {
        setFollowUpLead(null)
        fetchLeads()
      } else {
        setFollowUpError("Could not clear the follow-up")
      }
    } catch {
      setFollowUpError("Could not clear the follow-up")
    } finally {
      setActionLoading(false)
    }
  }

  const formatDate = (date: string | Date) => {
    return new Date(date).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    })
  }

  const formatTime = (date: string | Date) => {
    return new Date(date).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    })
  }

  return (
    <div className="space-y-6">
      {/* Stats Cards */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="border-l-4 border-l-blue-500">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Total Leads</p>
                  <p className="text-2xl font-bold">{stats.total}</p>
                </div>
                <Users className="h-8 w-8 text-blue-500 opacity-50" />
              </div>
            </CardContent>
          </Card>
          
          <Card className="border-l-4 border-l-green-500">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">New Leads</p>
                  <p className="text-2xl font-bold">{stats.new}</p>
                </div>
                <TrendingUp className="h-8 w-8 text-green-500 opacity-50" />
              </div>
            </CardContent>
          </Card>
          
          <Card className="border-l-4 border-l-yellow-500">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">In Progress</p>
                  <p className="text-2xl font-bold">{stats.contacted + stats.qualified}</p>
                </div>
                <Clock className="h-8 w-8 text-yellow-500 opacity-50" />
              </div>
            </CardContent>
          </Card>
          
          <Card className="border-l-4 border-l-emerald-500">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-muted-foreground">Converted</p>
                  <p className="text-2xl font-bold">{stats.converted}</p>
                </div>
                <CheckCircle2 className="h-8 w-8 text-emerald-500 opacity-50" />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Quick Stats */}
      {stats && (
        <div className="flex gap-4 text-sm">
          <span className="text-muted-foreground">
            Assigned to me: <strong className="text-foreground">{stats.assigned_to_me}</strong>
          </span>
          <span className="text-muted-foreground">|</span>
          <span className="text-muted-foreground">
            From my properties: <strong className="text-foreground">{stats.from_my_properties}</strong>
          </span>
        </div>
      )}

      {/* Follow-up queue */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Follow-up queue">
        {(
          [
            { id: "all", label: "All leads", count: null },
            { id: "overdue", label: "Overdue", count: stats?.overdue ?? 0 },
            { id: "today", label: "Due today", count: stats?.today ?? 0 },
            { id: "upcoming", label: "Upcoming", count: stats?.upcoming ?? 0 },
          ] as const
        ).map((tab) => (
          <Button
            key={tab.id}
            variant={followUpTab === tab.id ? "default" : "outline"}
            size="sm"
            className="h-8 text-xs"
            aria-pressed={followUpTab === tab.id}
            onClick={() => {
              setFollowUpTab(tab.id)
              setPage(1)
            }}
          >
            {tab.id === "overdue" && <AlertTriangle className="h-3.5 w-3.5 mr-1.5" />}
            {tab.id === "today" && <CalendarClock className="h-3.5 w-3.5 mr-1.5" />}
            {tab.label}
            {tab.count !== null && <span className="ml-1.5 font-semibold">{tab.count}</span>}
          </Button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3 items-start md:items-center justify-between">
        <div className="flex flex-wrap gap-2 items-center">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search leads..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              className="pl-9 w-[200px] h-9 text-sm"
            />
          </div>
          
          <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1) }}>
            <SelectTrigger className="w-[130px] h-9 text-sm">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="new">New</SelectItem>
              <SelectItem value="contacted">Contacted</SelectItem>
              <SelectItem value="qualified">Qualified</SelectItem>
              <SelectItem value="converted">Converted</SelectItem>
              <SelectItem value="lost">Lost</SelectItem>
            </SelectContent>
          </Select>
          
          <Select value={filterType} onValueChange={(v) => { setFilterType(v); setPage(1) }}>
            <SelectTrigger className="w-[150px] h-9 text-sm">
              <SelectValue placeholder="Filter" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Leads</SelectItem>
              <SelectItem value="assigned">Assigned to Me</SelectItem>
              <SelectItem value="my_properties">My Properties</SelectItem>
            </SelectContent>
          </Select>
        </div>
        
        <Button variant="outline" size="sm" onClick={() => fetchLeads()} className="h-9">
          <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
          Refresh
        </Button>
      </div>

      {/* Table */}
      <div className="border border-border rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-muted-foreground">Loading leads...</div>
        ) : leads.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground">
            <Users className="h-12 w-12 mx-auto mb-3 opacity-30" />
            <p>No leads found</p>
            <p className="text-xs mt-1">New leads will appear here when enquiries are submitted</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-border bg-muted/30">
                  <TableHead className="text-xs font-medium">Contact</TableHead>
                  <TableHead className="text-xs font-medium">Property</TableHead>
                  <TableHead className="text-xs font-medium">Status</TableHead>
                  <TableHead className="text-xs font-medium">Priority</TableHead>
                  <TableHead className="text-xs font-medium">Follow-up</TableHead>
                  <TableHead className="text-xs font-medium">Date</TableHead>
                  <TableHead className="text-xs font-medium text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leads.map((lead) => (
                  <TableRow key={lead._id} className="border-border">
                    <TableCell>
                      <div className="space-y-1">
                        <p className="text-sm font-medium text-foreground">{lead.name}</p>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Phone className="h-3 w-3" />
                          {lead.phone}
                        </div>
                        {lead.email && (
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Mail className="h-3 w-3" />
                            {lead.email}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {lead.property_name ? (
                        <div className="flex items-center gap-1.5">
                          <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
                          <a 
                            href={`/property/${lead.property_slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs text-primary hover:underline max-w-[150px] truncate block"
                          >
                            {lead.property_name}
                          </a>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">General Enquiry</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Select 
                        value={lead.status} 
                        onValueChange={(v) => handleStatusChange(lead._id, v as LeadStatus)}
                      >
                        <SelectTrigger className={`w-[100px] h-7 text-xs border ${STATUS_COLORS[lead.status]}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="new">New</SelectItem>
                          <SelectItem value="contacted">Contacted</SelectItem>
                          <SelectItem value="qualified">Qualified</SelectItem>
                          <SelectItem value="converted">Converted</SelectItem>
                          <SelectItem value="lost">Lost</SelectItem>
                        </SelectContent>
                      </Select>
                    </TableCell>
                    <TableCell>
                      <Badge className={`text-xs ${PRIORITY_COLORS[lead.priority]}`}>
                        {lead.priority}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {(() => {
                        const bucket = getFollowUpBucket(lead.next_follow_up, lead.status)
                        return (
                          <div className="space-y-1 text-xs">
                            {lead.next_follow_up ? (
                              <p className={bucket === "overdue" ? "font-medium text-destructive" : "text-foreground"}>
                                {bucket === "overdue" ? "Overdue: " : ""}
                                {formatDate(lead.next_follow_up)} {formatTime(lead.next_follow_up)}
                              </p>
                            ) : (
                              <p className="text-muted-foreground">Not scheduled</p>
                            )}
                            {lead.contact_outcome && (
                              <p className="text-muted-foreground">
                                {CONTACT_OUTCOME_LABELS[lead.contact_outcome as ContactOutcome] ?? lead.contact_outcome}
                              </p>
                            )}
                          </div>
                        )
                      })()}
                    </TableCell>
                    <TableCell>
                      <div className="text-xs text-muted-foreground">
                        <p>{formatDate(lead.created_at)}</p>
                        <p className="text-[10px]">{formatTime(lead.created_at)}</p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          asChild
                        >
                          <a href={`tel:${lead.phone}`} onClick={() => openFollowUp(lead)}>
                            <Phone className="h-3 w-3 mr-1" />
                            Call
                          </a>
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          asChild
                        >
                          <a
                            href={`https://wa.me/${lead.phone.replace(/\D/g, "")}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => openFollowUp(lead)}
                          >
                            <MessageSquare className="h-3 w-3 mr-1" />
                            WhatsApp
                          </a>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => openFollowUp(lead)}
                          title="Schedule follow-up"
                          aria-label="Schedule follow-up"
                        >
                          <CalendarClock className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => {
                            setSelectedLead(lead)
                            setShowNotesDialog(true)
                          }}
                          title="Add Note"
                        >
                          <StickyNote className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => {
                            setSelectedLead(lead)
                            setShowDetailDialog(true)
                          }}
                          title="View Details"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {pagination.pages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">
            Showing {leads.length} of {pagination.total} leads
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm">
              Page {page} of {pagination.pages}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(p => Math.min(pagination.pages, p + 1))}
              disabled={page === pagination.pages}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Notes Dialog */}
      <Dialog open={!!followUpLead} onOpenChange={(open) => !open && setFollowUpLead(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Follow-up for {followUpLead?.name}</DialogTitle>
            <DialogDescription>
              Record how the conversation went and when to follow up next.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="followup-date" className="text-sm font-medium">Next follow-up</label>
              <Input
                id="followup-date"
                type="datetime-local"
                value={followUpDate}
                min={toLocalInputValue(new Date())}
                onChange={(e) => setFollowUpDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="followup-outcome" className="text-sm font-medium">Contact outcome</label>
              <Select value={followUpOutcome} onValueChange={(v) => setFollowUpOutcome(v as ContactOutcome | "none")}>
                <SelectTrigger id="followup-outcome">
                  <SelectValue placeholder="Not recorded" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Not recorded</SelectItem>
                  {CONTACT_OUTCOMES.map((outcome) => (
                    <SelectItem key={outcome} value={outcome}>
                      {CONTACT_OUTCOME_LABELS[outcome]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="followup-note" className="text-sm font-medium">Note</label>
              <Textarea
                id="followup-note"
                value={followUpNote}
                maxLength={1000}
                rows={3}
                onChange={(e) => setFollowUpNote(e.target.value)}
                placeholder="What was discussed?"
              />
            </div>
            {followUpError && (
              <p role="alert" className="text-sm text-destructive">{followUpError}</p>
            )}
            <div className="flex justify-between gap-2">
              <Button
                variant="ghost"
                onClick={clearFollowUp}
                disabled={actionLoading || !followUpLead?.next_follow_up}
              >
                Clear follow-up
              </Button>
              <Button onClick={handleSaveFollowUp} disabled={actionLoading}>
                {actionLoading ? "Saving..." : "Save"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={showNotesDialog} onOpenChange={setShowNotesDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Lead Notes</DialogTitle>
            <DialogDescription>
              Add notes and track your communication history.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4 max-h-[400px] overflow-y-auto">
            {selectedLead?.notes && selectedLead.notes.length > 0 ? (
              <div className="space-y-3">
                {selectedLead.notes.map((note, i) => (
                  <div key={i} className="bg-muted/50 rounded-lg p-3">
                    <p className="text-sm">{note.content}</p>
                    <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
                      <span>{note.created_by_name || note.created_by_type}</span>
                      <span>•</span>
                      <span>{formatDate(note.created_at)} at {formatTime(note.created_at)}</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">No notes yet</p>
            )}
            <div className="space-y-2">
              <Textarea
                placeholder="Add a note..."
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                rows={3}
              />
              <Button 
                onClick={handleAddNote} 
                disabled={!newNote.trim() || actionLoading}
                className="w-full"
              >
                {actionLoading ? "Adding..." : "Add Note"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Detail Dialog */}
      <Dialog open={showDetailDialog} onOpenChange={setShowDetailDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Lead Details</DialogTitle>
            <DialogDescription>
              Full information about this enquiry.
            </DialogDescription>
          </DialogHeader>
          {selectedLead && (
            <div className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Contact</p>
                  <p className="text-sm font-semibold mt-1">{selectedLead.name}</p>
                  <p className="text-sm text-muted-foreground">{selectedLead.phone}</p>
                  {selectedLead.email && <p className="text-sm text-muted-foreground">{selectedLead.email}</p>}
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Property</p>
                  <p className="text-sm font-semibold mt-1">{selectedLead.property_name || "General Enquiry"}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Status</p>
                  <Badge className={`text-xs mt-1 ${STATUS_COLORS[selectedLead.status]}`}>
                    {selectedLead.status}
                  </Badge>
                </div>
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Priority</p>
                  <Badge className={`text-xs mt-1 ${PRIORITY_COLORS[selectedLead.priority]}`}>
                    {selectedLead.priority}
                  </Badge>
                </div>
              </div>
              {selectedLead.message && (
                <div>
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">Message</p>
                  <p className="text-sm bg-muted/50 rounded-lg p-3">{selectedLead.message}</p>
                </div>
              )}
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">Submitted</p>
                <p className="text-sm">{formatDate(selectedLead.created_at)} at {formatTime(selectedLead.created_at)}</p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
