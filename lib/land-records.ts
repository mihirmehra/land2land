export const MUTATION_STATUSES = ["unknown", "not_applicable", "pending", "completed", "disputed"] as const
export type MutationStatus = (typeof MUTATION_STATUSES)[number]

export const MUTATION_STATUS_LABELS: Record<MutationStatus, string> = {
  unknown: "Not stated",
  not_applicable: "Not applicable",
  pending: "Pending",
  completed: "Completed",
  disputed: "Disputed",
}

const MAX_IDENTIFIER_LENGTH = 60
const MAX_OTHER_IDENTIFIERS = 5
const IDENTIFIER_PATTERN = /^[\p{L}\p{N}\s\-/.,()#]+$/u

/** Details the owner or associate typed in. They are never proof of title. */
export interface LandRecords {
  khata_number?: string
  khatauni_number?: string
  jamabandi_number?: string
  land_record_reference?: string
  mutation_status: MutationStatus
  other_identifiers: Array<{ label: string; value: string }>
}

export type LandRecordsParse = { ok: true; value: LandRecords } | { ok: false; error: string }

const TEXT_FIELDS = ["khata_number", "khatauni_number", "jamabandi_number", "land_record_reference"] as const
const FIELD_LABELS: Record<(typeof TEXT_FIELDS)[number], string> = {
  khata_number: "Khata number",
  khatauni_number: "Khatauni number",
  jamabandi_number: "Jamabandi number",
  land_record_reference: "Land record reference",
}

function cleanIdentifier(value: unknown, label: string): { ok: true; value?: string } | { ok: false; error: string } {
  if (value === undefined || value === null) return { ok: true }
  if (typeof value !== "string") return { ok: false, error: `${label} must be text.` }
  const trimmed = value.trim().replace(/\s+/g, " ")
  if (!trimmed) return { ok: true }
  if (trimmed.length > MAX_IDENTIFIER_LENGTH) return { ok: false, error: `${label} must be at most ${MAX_IDENTIFIER_LENGTH} characters.` }
  if (!IDENTIFIER_PATTERN.test(trimmed)) return { ok: false, error: `${label} contains characters that are not allowed.` }
  return { ok: true, value: trimmed }
}

/** Validates the land record details; only known fields survive. */
export function parseLandRecords(input: unknown): LandRecordsParse {
  if (input === null || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "Land records must be an object." }
  }
  const raw = input as Record<string, unknown>
  const value: LandRecords = { mutation_status: "unknown", other_identifiers: [] }

  for (const field of TEXT_FIELDS) {
    const result = cleanIdentifier(raw[field], FIELD_LABELS[field])
    if (!result.ok) return result
    if (result.value) value[field] = result.value
  }

  if (raw.mutation_status !== undefined && raw.mutation_status !== null && raw.mutation_status !== "") {
    if (typeof raw.mutation_status !== "string" || !(MUTATION_STATUSES as readonly string[]).includes(raw.mutation_status)) {
      return { ok: false, error: "Mutation status is not recognised." }
    }
    value.mutation_status = raw.mutation_status as MutationStatus
  }

  if (raw.other_identifiers !== undefined && raw.other_identifiers !== null) {
    if (!Array.isArray(raw.other_identifiers)) return { ok: false, error: "Other identifiers must be a list." }
    if (raw.other_identifiers.length > MAX_OTHER_IDENTIFIERS) {
      return { ok: false, error: `Add at most ${MAX_OTHER_IDENTIFIERS} other identifiers.` }
    }
    for (const entry of raw.other_identifiers) {
      if (entry === null || typeof entry !== "object") return { ok: false, error: "Each identifier needs a label and a value." }
      const label = cleanIdentifier((entry as Record<string, unknown>).label, "Identifier label")
      if (!label.ok) return label
      const identifier = cleanIdentifier((entry as Record<string, unknown>).value, "Identifier value")
      if (!identifier.ok) return identifier
      if (!label.value || !identifier.value) return { ok: false, error: "Each identifier needs a label and a value." }
      value.other_identifiers.push({ label: label.value, value: identifier.value })
    }
  }

  return { ok: true, value }
}

export type ListingWriteBody = Record<string, any>

/**
 * Prepares a listing write from an untrusted body: `verification` can only be set by
 * an admin through the verification route, and `land_records` is validated and normalised.
 */
export function applyLandRecordInput(
  body: unknown,
): { ok: true; body: ListingWriteBody } | { ok: false; error: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { ok: false, error: "Invalid request body." }
  const { verification: _ignored, ...rest } = body as ListingWriteBody
  if (!("land_records" in rest)) return { ok: true, body: rest }
  if (rest.land_records === null) {
    const { land_records: _removed, ...withoutRecords } = rest
    return { ok: true, body: withoutRecords }
  }
  const parsed = parseLandRecords(rest.land_records)
  if (!parsed.ok) return parsed
  return { ok: true, body: { ...rest, land_records: parsed.value } }
}

export const VERIFICATION_LEVELS = [
  "unverified",
  "documents_submitted",
  "documents_reviewed",
  "site_visit_completed",
  "additional_checks_completed",
] as const
export type VerificationLevel = (typeof VERIFICATION_LEVELS)[number]

/** What each badge means. Nothing here claims legal title or a dispute-free record. */
export const VERIFICATION_COPY: Record<VerificationLevel, { label: string; checked: string }> = {
  unverified: { label: "Unverified", checked: "No documents or checks have been recorded for this listing." },
  documents_submitted: {
    label: "Documents submitted",
    checked: "The owner uploaded land records. Our team has not reviewed them yet.",
  },
  documents_reviewed: {
    label: "Documents reviewed",
    checked: "Our team reviewed the uploaded records for completeness and readability. This is not a legal title check.",
  },
  site_visit_completed: {
    label: "Site visit completed",
    checked: "A site visit to the land was completed and recorded. This does not confirm legal title.",
  },
  additional_checks_completed: {
    label: "Additional checks completed",
    checked: "Our team recorded further checks, described below. This is not a legal title opinion.",
  },
}

export const VERIFICATION_DISCLAIMER =
  "Verification badges describe checks we performed. They do not guarantee clear title, ownership or freedom from disputes. Consult a qualified lawyer before buying."

export interface VerificationHistoryEntry {
  level: VerificationLevel
  at: Date | string
  by: string
  note?: string
}

export interface VerificationState {
  level: VerificationLevel
  checked_at?: Date | string
  checked_by?: string
  note?: string
  documents_fingerprint?: string
  history?: VerificationHistoryEntry[]
}

const MAX_HISTORY = 20
const MIN_ADDITIONAL_CHECK_NOTE = 10
const MAX_NOTE = 500

export function isVerificationLevel(value: unknown): value is VerificationLevel {
  return typeof value === "string" && (VERIFICATION_LEVELS as readonly string[]).includes(value)
}

function levelIndex(level: VerificationLevel) {
  return VERIFICATION_LEVELS.indexOf(level)
}

type DocumentsShape = Record<string, { url?: unknown } | null | undefined> | null | undefined

function uploadedDocumentUrls(documents: unknown): string[] {
  if (!documents || typeof documents !== "object") return []
  return Object.entries(documents as NonNullable<DocumentsShape>)
    .map(([key, file]) => (file && typeof file.url === "string" && file.url ? `${key}:${file.url}` : ""))
    .filter(Boolean)
    .sort()
}

export function hasUploadedDocuments(documents: unknown) {
  return uploadedDocumentUrls(documents).length > 0
}

/** Identifies the exact set of files a reviewer looked at. */
export function documentsFingerprint(documents: unknown) {
  return uploadedDocumentUrls(documents).join("|")
}

export interface VerifiableListing {
  documents?: unknown
  verification?: Partial<VerificationState> | null
}

/**
 * The level that is true right now. A granted level lapses to "documents submitted"
 * when the uploaded files have changed since they were reviewed, and to "unverified"
 * when no documents remain.
 */
export function effectiveVerificationLevel(listing: VerifiableListing): VerificationLevel {
  const base: VerificationLevel = hasUploadedDocuments(listing.documents) ? "documents_submitted" : "unverified"
  const stored = listing.verification
  if (!stored || !isVerificationLevel(stored.level) || levelIndex(stored.level) <= levelIndex("documents_submitted")) return base
  if (base === "unverified") return base
  if ((stored.documents_fingerprint ?? "") !== documentsFingerprint(listing.documents)) return base
  return stored.level
}

export interface LevelChangeInput {
  listing: VerifiableListing
  target: VerificationLevel
  adminId: string
  note?: unknown
  hasCompletedVisit: boolean
  now?: Date
}

export type LevelChangeResult = { ok: true; next: VerificationState } | { ok: false; error: string }

/**
 * Decides whether an admin may move a listing to `target`. A badge is only granted
 * when the workflow behind it is complete, one step at a time.
 */
export function planVerificationChange(input: LevelChangeInput): LevelChangeResult {
  const { listing, target, adminId, hasCompletedVisit } = input
  const now = input.now ?? new Date()
  const note = typeof input.note === "string" ? input.note.trim().slice(0, MAX_NOTE) : ""
  const current = effectiveVerificationLevel(listing)
  const history = [...(listing.verification?.history ?? [])]

  const record = (level: VerificationLevel): VerificationState => {
    const entry: VerificationHistoryEntry = { level, at: now, by: adminId, ...(note ? { note } : {}) }
    return {
      level,
      checked_at: now,
      checked_by: adminId,
      ...(note ? { note } : {}),
      documents_fingerprint: documentsFingerprint(listing.documents),
      history: [...history, entry].slice(-MAX_HISTORY),
    }
  }

  if (target === "unverified" || target === "documents_submitted") {
    if (levelIndex(current) <= levelIndex("documents_submitted")) return { ok: false, error: "There is no admin-granted level to remove." }
    if (!note) return { ok: false, error: "Add a reason when removing a verification level." }
    return { ok: true, next: record(hasUploadedDocuments(listing.documents) ? "documents_submitted" : "unverified") }
  }

  if (target === current) return { ok: false, error: "The listing is already at this level." }
  if (levelIndex(target) > levelIndex(current) + 1) {
    const needed = VERIFICATION_LEVELS[levelIndex(current) + 1]
    return { ok: false, error: `Complete "${VERIFICATION_COPY[needed].label}" before granting this level.` }
  }
  if (levelIndex(target) < levelIndex(current)) {
    if (!note) return { ok: false, error: "Add a reason when lowering a verification level." }
    return { ok: true, next: record(target) }
  }

  if (target === "documents_reviewed" && !hasUploadedDocuments(listing.documents)) {
    return { ok: false, error: "Upload land records before marking them reviewed." }
  }
  if (target === "site_visit_completed" && !hasCompletedVisit) {
    return { ok: false, error: "A completed site visit is required for this level." }
  }
  if (target === "additional_checks_completed" && note.length < MIN_ADDITIONAL_CHECK_NOTE) {
    return { ok: false, error: "Describe the additional checks that were completed." }
  }
  return { ok: true, next: record(target) }
}

export interface PublicVerification {
  level: VerificationLevel
  label: string
  checked: string
  checked_at: string | null
  note: string | null
  disclaimer: string
}

export function publicVerification(listing: VerifiableListing): PublicVerification {
  const level = effectiveVerificationLevel(listing)
  const granted = levelIndex(level) > levelIndex("documents_submitted")
  const checkedAt = granted ? listing.verification?.checked_at : undefined
  return {
    level,
    label: VERIFICATION_COPY[level].label,
    checked: VERIFICATION_COPY[level].checked,
    checked_at: checkedAt ? new Date(checkedAt).toISOString() : null,
    note: granted && level === "additional_checks_completed" ? (listing.verification?.note ?? null) : null,
    disclaimer: VERIFICATION_DISCLAIMER,
  }
}

const PRIVATE_LISTING_FIELDS = [
  "documents",
  "land_records",
  "verification",
  "review_notes",
  "reviewed_by",
  "reviewed_at",
  "submission_count",
  "submitted_at",
] as const

/**
 * Removes private fields from a listing before it is sent to the public.
 * Original documents and typed land record numbers never leave the server.
 */
export function sanitizePublicListing<T extends Record<string, unknown>>(listing: T) {
  const copy: Record<string, unknown> = { ...listing }
  for (const field of PRIVATE_LISTING_FIELDS) delete copy[field]
  const documentCount = uploadedDocumentUrls(listing.documents).length
  return {
    ...copy,
    documents_available: documentCount > 0,
    documents_count: documentCount,
    land_records_provided: Boolean(listing.land_records && typeof listing.land_records === "object"),
    verification: publicVerification(listing as VerifiableListing),
  }
}
