export const MAX_COMPARE = 3
export const NOT_AVAILABLE = "Not available"

const OBJECT_ID_PATTERN = /^[a-f0-9]{24}$/i

/** Parses `ids=a,b,c` into unique, well-formed ids capped at MAX_COMPARE. */
export function parseCompareIds(value: string | string[] | null | undefined): string[] {
  const raw = Array.isArray(value) ? value.join(",") : (value ?? "")
  const seen = new Set<string>()
  for (const part of raw.split(",")) {
    const id = part.trim().toLowerCase()
    if (OBJECT_ID_PATTERN.test(id)) seen.add(id)
    if (seen.size >= MAX_COMPARE) break
  }
  return [...seen]
}

export function buildCompareUrl(ids: string[], origin = ""): string {
  const unique = parseCompareIds(ids.join(","))
  return unique.length === 0 ? `${origin}/compare` : `${origin}/compare?ids=${unique.join(",")}`
}

/** Fields safe to show publicly. Document files are reduced to yes/no, never exposed. */
export interface ComparableProperty {
  id: string
  slug: string
  name: string
  image: string | null
  property_type: string | null
  location: string | null
  lowest_price: number | null
  max_price: number | null
  area_value: number | null
  area_unit: string | null
  area_sqft: number | null
  ownership_type: string | null
  zoning: string | null
  facing: string | null
  road_access: boolean | null
  road_width: number | null
  water_available: boolean | null
  electricity_available: boolean | null
  corner_plot: boolean | null
  documents: string[]
}

const DOCUMENT_LABELS: Record<string, string> = {
  fard: "Fard",
  intkal: "Intkal",
  girdawari: "Girdawari",
  shizra: "Shizra",
}

function positive(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null
}

function flag(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null
}

export function toComparable(doc: Record<string, unknown>): ComparableProperty {
  const documents = doc.documents && typeof doc.documents === "object" ? (doc.documents as Record<string, unknown>) : {}
  const location = [text(doc.neighborhood), text(doc.city), text(doc.state)].filter(Boolean).join(", ")
  return {
    id: String(doc._id),
    slug: text(doc.slug) ?? String(doc._id),
    name: text(doc.property_name) ?? "Untitled property",
    image: text(doc.main_thumbnail),
    property_type: text(doc.property_type),
    location: location || null,
    lowest_price: positive(doc.lowest_price),
    max_price: positive(doc.max_price),
    area_value: positive(doc.area_value),
    area_unit: text(doc.area_unit),
    area_sqft: positive(doc.area_sqft),
    ownership_type: text(doc.ownership_type),
    zoning: text(doc.zoning),
    facing: text(doc.facing),
    road_access: flag(doc.road_access),
    road_width: positive(doc.road_width),
    water_available: flag(doc.water_available),
    electricity_available: flag(doc.electricity_available),
    corner_plot: flag(doc.corner_plot),
    documents: Object.keys(DOCUMENT_LABELS).filter((key) => Boolean(documents[key])).map((key) => DOCUMENT_LABELS[key]),
  }
}

export function formatInr(value: number): string {
  return `₹${Math.round(value).toLocaleString("en-IN")}`
}

function humanize(value: string): string {
  return value.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
}

function yesNo(value: boolean | null): string {
  return value === null ? NOT_AVAILABLE : value ? "Yes" : "No"
}

/** Price per area unit, only when both a price and a real area are known. */
export function pricePerUnit(property: ComparableProperty): string {
  if (property.lowest_price === null) return NOT_AVAILABLE
  if (property.area_value !== null && property.area_unit) {
    return `${formatInr(property.lowest_price / property.area_value)} per ${humanize(property.area_unit).toLowerCase()}`
  }
  if (property.area_sqft !== null) return `${formatInr(property.lowest_price / property.area_sqft)} per sq ft`
  return NOT_AVAILABLE
}

export interface CompareRow {
  key: string
  label: string
  values: string[]
}

export function buildCompareRows(properties: ComparableProperty[]): CompareRow[] {
  const row = (key: string, label: string, read: (property: ComparableProperty) => string | null): CompareRow => ({
    key,
    label,
    values: properties.map((property) => read(property) ?? NOT_AVAILABLE),
  })

  return [
    row("price", "Price", (p) =>
      p.lowest_price === null
        ? null
        : p.max_price !== null && p.max_price !== p.lowest_price
          ? `${formatInr(p.lowest_price)} to ${formatInr(p.max_price)}`
          : formatInr(p.lowest_price),
    ),
    row("area", "Total land area", (p) =>
      p.area_value !== null && p.area_unit
        ? `${p.area_value.toLocaleString("en-IN")} ${humanize(p.area_unit).toLowerCase()}`
        : p.area_sqft !== null
          ? `${p.area_sqft.toLocaleString("en-IN")} sq ft`
          : null,
    ),
    row("price_per_unit", "Price per unit", (p) => {
      const value = pricePerUnit(p)
      return value === NOT_AVAILABLE ? null : value
    }),
    row("land_type", "Land type", (p) => (p.property_type ? humanize(p.property_type) : null)),
    row("location", "Location", (p) => p.location),
    row("ownership", "Ownership type", (p) => (p.ownership_type ? humanize(p.ownership_type) : null)),
    row("zoning", "Zoning", (p) => (p.zoning ? humanize(p.zoning) : null)),
    row("facing", "Facing", (p) => (p.facing ? humanize(p.facing) : null)),
    row("road", "Road access", (p) =>
      p.road_access === true && p.road_width !== null ? `Yes, ${p.road_width} ft wide` : yesNo(p.road_access) === NOT_AVAILABLE ? null : yesNo(p.road_access),
    ),
    row("water", "Water available", (p) => (p.water_available === null ? null : yesNo(p.water_available))),
    row("electricity", "Electricity available", (p) => (p.electricity_available === null ? null : yesNo(p.electricity_available))),
    row("corner", "Corner plot", (p) => (p.corner_plot === null ? null : yesNo(p.corner_plot))),
    row("documents", "Land records on file", (p) => (p.documents.length > 0 ? p.documents.join(", ") : null)),
  ]
}
