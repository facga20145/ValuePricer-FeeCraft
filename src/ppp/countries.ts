/** Países que se muestran primero en el selector. */
export const FEATURED_COUNTRIES = ['US', 'PE', 'MX', 'CO', 'AR', 'CL', 'ES', 'CA', 'GB', 'DE'] as const

let displayNames: Intl.DisplayNames | null | undefined

/** "Perú" a partir de "PE". Si el navegador no lo soporta, devuelve el código. */
export function countryName(code: string): string {
  if (displayNames === undefined) {
    try {
      displayNames = new Intl.DisplayNames(['es'], { type: 'region' })
    } catch {
      displayNames = null
    }
  }
  try {
    return displayNames?.of(code) ?? code
  } catch {
    return code
  }
}

export interface CountryOption {
  code: string
  name: string
}

/** Opciones del selector: destacados primero, el resto por nombre. */
export function countryOptions(codes: readonly string[]): { featured: CountryOption[]; rest: CountryOption[] } {
  const available = new Set(codes)
  const featured = FEATURED_COUNTRIES.filter((c) => available.has(c)).map((code) => ({ code, name: countryName(code) }))
  const featuredSet = new Set<string>(FEATURED_COUNTRIES)
  const rest = codes
    .filter((c) => !featuredSet.has(c))
    .map((code) => ({ code, name: countryName(code) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))
  return { featured, rest }
}
