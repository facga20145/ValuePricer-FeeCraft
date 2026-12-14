import { z } from 'zod'
import { BASE_CURRENCY, CURRENCY_CODES, currencyCodeSchema, type CurrencyCode } from './currencies'
import { FALLBACK_RATES } from './fallbackRates'

/** Tipos de cambio desde USD: 1 USD = rates[X] unidades de X. */
export const ratesSnapshotSchema = z.object({
  rates: z.partialRecord(currencyCodeSchema, z.number().positive().finite()),
  /** Fecha del dato más antiguo usado (YYYY-MM-DD). */
  date: z.string(),
  /** Cuándo se descargó (ms desde epoch). */
  fetchedAt: z.number(),
  sources: z.array(z.string()),
})
export type RatesSnapshot = z.infer<typeof ratesSnapshotSchema>

/**
 * - fresh: descargado ahora o caché de menos de 12 h.
 * - stale: la API falló; se usa el último valor guardado.
 * - fallback: la API falló y no había caché; se usan valores incluidos en la app.
 */
export type RatesStatus = 'fresh' | 'stale' | 'fallback'

export const RATES_CACHE_KEY = 'feecraft_fx_v1'
export const RATES_TTL_MS = 12 * 60 * 60 * 1000
const REQUEST_TIMEOUT_MS = 8000

type FetchFn = (url: string, init?: RequestInit) => Promise<Response>

interface ProviderResult {
  rates: Partial<Record<CurrencyCode, number>>
  date: string
  source: string
}

interface Provider {
  name: string
  currencies: readonly CurrencyCode[]
  fetch: (fetchFn: FetchFn) => Promise<ProviderResult>
}

const TARGETS = CURRENCY_CODES.filter((c) => c !== BASE_CURRENCY)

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

function pick(rates: Record<string, number>, currencies: readonly CurrencyCode[], lowercase = false) {
  const out: Partial<Record<CurrencyCode, number>> = {}
  for (const code of currencies) {
    const value = rates[lowercase ? code.toLowerCase() : code]
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) out[code] = value
  }
  return out
}

const rateMap = z.record(z.string(), z.number())

/**
 * Frankfurter (BCE): solo tiene USD, EUR y MXN de nuestras monedas.
 * Se usa api.frankfurter.dev: api.frankfurter.app redirige (301) sin
 * cabeceras CORS y el navegador bloquea la respuesta.
 */
export const frankfurter: Provider = {
  name: 'Frankfurter (BCE)',
  currencies: ['EUR', 'MXN'],
  async fetch(fetchFn) {
    const data = z
      .object({ date: z.string(), rates: rateMap })
      .parse(await getJson(fetchFn, 'https://api.frankfurter.dev/v1/latest?from=USD&to=EUR,MXN'))
    return { rates: pick(data.rates, this.currencies), date: data.date, source: this.name }
  },
}

/** ExchangeRate-API (acceso abierto, sin key): cubre PEN, COP, ARS y CLP. */
export const exchangeRateApi: Provider = {
  name: 'ExchangeRate-API',
  currencies: TARGETS,
  async fetch(fetchFn) {
    const data = z
      .object({ result: z.literal('success'), time_last_update_unix: z.number(), rates: rateMap })
      .parse(await getJson(fetchFn, 'https://open.er-api.com/v6/latest/USD'))
    return {
      rates: pick(data.rates, this.currencies),
      date: new Date(data.time_last_update_unix * 1000).toISOString().slice(0, 10),
      source: this.name,
    }
  },
}

/** fawazahmed0/currency-api vía jsDelivr: respaldo para cualquier moneda. */
export const currencyApi: Provider = {
  name: 'currency-api',
  currencies: TARGETS,
  async fetch(fetchFn) {
    const data = z
      .object({ date: z.string(), usd: rateMap })
      .parse(
        await getJson(fetchFn, 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json'),
      )
    return { rates: pick(data.usd, this.currencies, true), date: data.date, source: this.name }
  },
}

/** En orden de preferencia: cada moneda se toma del primer proveedor que la tenga. */
export const PROVIDERS: Provider[] = [frankfurter, exchangeRateApi, currencyApi]

/**
 * Descarga de todos los proveedores en paralelo y combina. Lanza error si
 * ninguna moneda pudo obtenerse.
 */
export async function fetchRates(fetchFn: FetchFn, now: number, providers = PROVIDERS): Promise<RatesSnapshot> {
  const results = await Promise.allSettled(providers.map((p) => p.fetch(fetchFn)))
  const rates: Partial<Record<CurrencyCode, number>> = {}
  const dates: string[] = []
  const sources = new Set<string>()

  for (const result of results) {
    if (result.status !== 'fulfilled') continue
    let used = false
    for (const [code, value] of Object.entries(result.value.rates) as [CurrencyCode, number][]) {
      if (rates[code] === undefined) {
        rates[code] = value
        used = true
      }
    }
    if (used) {
      dates.push(result.value.date)
      sources.add(result.value.source)
    }
  }

  if (Object.keys(rates).length === 0) throw new Error('No se pudo obtener ningún tipo de cambio')
  return { rates, date: dates.sort()[0], fetchedAt: now, sources: [...sources] }
}

export function readRatesCache(storage: Storage): RatesSnapshot | null {
  try {
    const raw = storage.getItem(RATES_CACHE_KEY)
    if (!raw) return null
    const parsed = ratesSnapshotSchema.safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

function writeRatesCache(storage: Storage, snapshot: RatesSnapshot): void {
  try {
    storage.setItem(RATES_CACHE_KEY, JSON.stringify(snapshot))
  } catch {
    // Sin localStorage: se vuelve a descargar en la próxima visita.
  }
}

export interface LoadRatesOptions {
  fetchFn?: FetchFn
  storage?: Storage
  now?: number
  providers?: Provider[]
}

export interface LoadedRates {
  snapshot: RatesSnapshot
  status: RatesStatus
}

/**
 * Devuelve los tipos de cambio:
 * 1. Caché de menos de 12 h → sin red.
 * 2. Descarga; las monedas que falten se completan con la caché anterior.
 * 3. Si la descarga falla: la caché aunque esté vencida ("stale").
 * 4. Sin caché: valores incluidos en la app ("fallback").
 */
export async function loadRates({
  fetchFn = (url, init) => fetch(url, init),
  storage = globalThis.localStorage,
  now = Date.now(),
  providers = PROVIDERS,
}: LoadRatesOptions = {}): Promise<LoadedRates> {
  const cached = storage ? readRatesCache(storage) : null
  if (cached && now - cached.fetchedAt < RATES_TTL_MS) return { snapshot: cached, status: 'fresh' }

  try {
    const fetched = await fetchRates(fetchFn, now, providers)
    const reused = cached
      ? (Object.keys(cached.rates) as CurrencyCode[]).filter((code) => fetched.rates[code] === undefined)
      : []
    const snapshot: RatesSnapshot =
      cached && reused.length > 0
        ? {
            ...fetched,
            rates: { ...cached.rates, ...fetched.rates },
            // Si alguna moneda sale de la caché, la fecha es la más antigua.
            date: [fetched.date, cached.date].sort()[0],
            sources: [...new Set([...fetched.sources, ...cached.sources])],
          }
        : fetched
    if (storage) writeRatesCache(storage, snapshot)
    return { snapshot, status: 'fresh' }
  } catch {
    if (cached) return { snapshot: cached, status: 'stale' }
    return { snapshot: FALLBACK_RATES, status: 'fallback' }
  }
}
