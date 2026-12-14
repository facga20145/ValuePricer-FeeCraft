import { z } from 'zod'
import { priceLevelSchema } from '../pricing'

/**
 * Nivel de precios de cada país respecto de EE. UU. (EE. UU. = 1), calculado
 * con dos series del Banco Mundial: PA.NUS.PPP (factor de conversión PPP) /
 * PA.NUS.FCRF (tipo de cambio oficial, promedio anual). Es lo mismo que el
 * indicador PA.NUS.PPPC.RF, que el Banco Mundial archivó.
 */

/** Código ISO 3166-1 alfa-2 (PE, US, ...). */
export const countryCodeSchema = z.string().regex(/^[A-Z]{2}$/)

export const priceLevelEntrySchema = z.object({
  level: priceLevelSchema,
  /** Año de los datos. */
  year: z.number().int(),
})
export type PriceLevelEntry = z.infer<typeof priceLevelEntrySchema>

/** public/ppp-fallback.json, generado con `pnpm update:ppp`. */
export const priceLevelTableSchema = z.object({
  source: z.string(),
  generatedAt: z.string(),
  levels: z.record(countryCodeSchema, priceLevelEntrySchema),
})
export type PriceLevelTable = z.infer<typeof priceLevelTableSchema>

const cacheEntrySchema = priceLevelEntrySchema.extend({ fetchedAt: z.number() })
const cacheSchema = z.record(countryCodeSchema, cacheEntrySchema)
type PriceLevelCache = z.infer<typeof cacheSchema>

/**
 * - fresh: descargado ahora o caché de menos de 30 días.
 * - stale: la API falló; se usa la caché vencida.
 * - fallback: la API falló y no había caché; se usa el JSON incluido en la app.
 */
export type PriceLevelStatus = 'fresh' | 'stale' | 'fallback'

export interface LoadedPriceLevel extends PriceLevelEntry {
  status: PriceLevelStatus
}

export const PPP_CACHE_KEY = 'feecraft_ppp_v1'
export const PPP_TTL_MS = 30 * 24 * 60 * 60 * 1000
/** Años hacia atrás que se aceptan; los datos PPP salen con ~1 año de retraso. */
const MAX_AGE_YEARS = 5
const REQUEST_TIMEOUT_MS = 15000
const API = 'https://api.worldbank.org/v2'

type FetchFn = (url: string, init?: RequestInit) => Promise<Response>

async function getJson(fetchFn: FetchFn, url: string): Promise<unknown> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  try {
    const res = await fetchFn(url, { signal: controller.signal })
    if (!res.ok) throw new Error(`HTTP ${res.status} en ${url}`)
    return await res.json()
  } finally {
    clearTimeout(timer)
  }
}

const worldBankRowSchema = z.object({
  indicator: z.object({ id: z.string() }),
  date: z.string(),
  value: z.number().nullable(),
})
const worldBankResponseSchema = z.tuple([z.unknown(), z.array(worldBankRowSchema).nullable()])

/**
 * Nivel de precios de un país desde la API del Banco Mundial. Usa el año más
 * reciente que tenga las dos series: mezclar años distorsiona el ratio.
 */
export async function fetchPriceLevel(country: string, fetchFn: FetchFn = fetch): Promise<PriceLevelEntry> {
  if (country === 'US') return { level: 1, year: new Date().getFullYear() - 1 }
  const url = `${API}/country/${country}/indicator/PA.NUS.PPP;PA.NUS.FCRF?format=json&source=2&mrv=${MAX_AGE_YEARS}&per_page=50`
  const [, rows] = worldBankResponseSchema.parse(await getJson(fetchFn, url))

  const byYear = new Map<string, { ppp?: number; fx?: number }>()
  for (const row of rows ?? []) {
    if (row.value === null || row.value <= 0) continue
    const entry = byYear.get(row.date) ?? {}
    if (row.indicator.id === 'PA.NUS.PPP') entry.ppp = row.value
    if (row.indicator.id === 'PA.NUS.FCRF') entry.fx = row.value
    byYear.set(row.date, entry)
  }

  const year = [...byYear.keys()].sort().reverse().find((y) => byYear.get(y)!.ppp && byYear.get(y)!.fx)
  if (!year) throw new Error(`Sin datos PPP recientes para ${country}`)
  const { ppp, fx } = byYear.get(year)!
  return priceLevelEntrySchema.parse({ level: Math.round((ppp! / fx!) * 1000) / 1000, year: Number(year) })
}

/** Tabla incluida en la app (public/ppp-fallback.json). */
export async function loadFallbackTable(
  fetchFn: FetchFn = fetch,
  url = `${import.meta.env.BASE_URL}ppp-fallback.json`,
): Promise<PriceLevelTable> {
  return priceLevelTableSchema.parse(await getJson(fetchFn, url))
}

function defaultStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

function readCache(storage: Storage | null): PriceLevelCache {
  try {
    const raw = storage?.getItem(PPP_CACHE_KEY)
    if (!raw) return {}
    const parsed = cacheSchema.safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data : {}
  } catch {
    return {}
  }
}

function writeCache(storage: Storage | null, cache: PriceLevelCache) {
  try {
    storage?.setItem(PPP_CACHE_KEY, JSON.stringify(cache))
  } catch {
    // Modo privado o cuota llena: se vuelve a descargar la próxima vez.
  }
}

interface LoadOptions {
  fallback: PriceLevelTable | null
  fetchFn?: FetchFn
  storage?: Storage | null
  now?: number
}

/**
 * Nivel de precios de un país: caché de 30 días → API del Banco Mundial →
 * caché vencida → JSON incluido en la app. null si no hay datos de ese país.
 */
export async function loadPriceLevel(
  country: string,
  { fallback, fetchFn = fetch, storage = defaultStorage(), now = Date.now() }: LoadOptions,
): Promise<LoadedPriceLevel | null> {
  const cache = readCache(storage)
  const cached = cache[country]
  if (cached && now - cached.fetchedAt < PPP_TTL_MS) return { level: cached.level, year: cached.year, status: 'fresh' }

  try {
    const entry = await fetchPriceLevel(country, fetchFn)
    writeCache(storage, { ...cache, [country]: { ...entry, fetchedAt: now } })
    return { ...entry, status: 'fresh' }
  } catch {
    if (cached) return { level: cached.level, year: cached.year, status: 'stale' }
    const bundled = fallback?.levels[country]
    return bundled ? { ...bundled, status: 'fallback' } : null
  }
}

/** Ajuste por país guardado en la cotización, con el dato congelado al elegirlo. */
export const pppConfigSchema = z.object({
  enabled: z.boolean(),
  country: countryCodeSchema,
  priceLevel: priceLevelSchema,
  year: z.number().int(),
})
export type PppConfig = z.infer<typeof pppConfigSchema>

export const DEFAULT_PPP_CONFIG: PppConfig = { enabled: false, country: 'US', priceLevel: 1, year: 2025 }
