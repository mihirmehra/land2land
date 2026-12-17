export type PropertyValidationField = "property_name" | "lowest_price"

export interface PropertyValidationError {
  field: PropertyValidationField
  error: string
}

export function validatePropertyRequiredFields(
  input: unknown,
  existing?: Record<string, unknown> | null,
): PropertyValidationError | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { field: "property_name", error: "Property details are required." }
  }
  const body = input as Record<string, unknown>
  const nameValue = Object.prototype.hasOwnProperty.call(body, "property_name")
    ? body.property_name
    : existing?.property_name

  if (typeof nameValue !== "string" || !nameValue.trim()) {
    return { field: "property_name", error: "Property name is required." }
  }

  const priceValue = Object.prototype.hasOwnProperty.call(body, "lowest_price")
    ? body.lowest_price
    : existing?.lowest_price
  const priceText = typeof priceValue === "string" ? priceValue.trim() : priceValue
  const price = priceText === "" || priceText === null || priceText === undefined ? Number.NaN : Number(priceText)

  if (!Number.isFinite(price) || price <= 0) {
    return { field: "lowest_price", error: "Enter a valid price greater than zero." }
  }

  return null
}

export function normalizePropertyRequiredFields<T extends Record<string, unknown>>(input: T): T {
  return {
    ...input,
    property_name: (input.property_name as string).trim(),
    lowest_price: Number(input.lowest_price),
  }
}
