/** Países que se muestran primero en el selector. */
export const FEATURED_COUNTRIES = ['US', 'PE', 'MX', 'CO', 'AR', 'CL', 'ES', 'CA', 'GB', 'DE'] as const

const displayNames = new Map<string, Intl.DisplayNames | null>()

/** "Perú" a partir de "PE". Si el navegador no lo soporta, devuelve el código. */
export function countryName(code: string, locale = 'es'): string {
  if (!displayNames.has(locale)) {
    try {
      displayNames.set(locale, new Intl.DisplayNames([locale], { type: 'region' }))
    } catch {
      displayNames.set(locale, null)
    }
  }
  try {
    return displayNames.get(locale)?.of(code) ?? code
  } catch {
    return code
  }
}

export interface CountryOption {
  code: string
  name: string
}

/** Opciones del selector: destacados primero, el resto por nombre. */
export function countryOptions(
  codes: readonly string[],
  locale = 'es',
): { featured: CountryOption[]; rest: CountryOption[] } {
  const available = new Set(codes)
  const featured = FEATURED_COUNTRIES.filter((c) => available.has(c)).map((code) => ({
    code,
    name: countryName(code, locale),
  }))
  const featuredSet = new Set<string>(FEATURED_COUNTRIES)
  const rest = codes
    .filter((c) => !featuredSet.has(c))
    .map((code) => ({ code, name: countryName(code, locale) }))
    .sort((a, b) => a.name.localeCompare(b.name, locale))
  return { featured, rest }
}
