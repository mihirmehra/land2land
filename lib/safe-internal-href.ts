const INTERNAL_ORIGIN = "https://land2land.invalid"

export function getSafeInternalHref(value: unknown): string {
  if (typeof value !== "string" || value.length > 512 || !value.startsWith("/") || value.startsWith("//")) {
    return "/"
  }

  try {
    const destination = new URL(value, INTERNAL_ORIGIN)
    return destination.origin === INTERNAL_ORIGIN ? value : "/"
  } catch {
    return "/"
  }
}
