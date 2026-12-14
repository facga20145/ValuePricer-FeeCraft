import { describe, expect, it, vi } from 'vitest'
import { fetchPriceLevel, loadPriceLevel, PPP_CACHE_KEY, PPP_TTL_MS, type PriceLevelTable } from './priceLevels'
import { countryName, countryOptions } from './countries'

const NOW = Date.UTC(2026, 11, 14)
const DAY = 24 * 60 * 60 * 1000

const row = (id: string, date: string, value: number | null) => ({ indicator: { id }, date, value })

/** Respuesta real recortada de la API para Perú. */
const PERU_ROWS = [
  row('PA.NUS.PPP', '2025', 1.8359),
  row('PA.NUS.PPP', '2024', 1.7899),
  row('PA.NUS.FCRF', '2025', 3.5671),
  row('PA.NUS.FCRF', '2024', 3.7525),
]
const PERU = [{ page: 1, pages: 1, per_page: 50, total: 4 }, PERU_ROWS]

const respond = (body: unknown) => vi.fn(async () => new Response(JSON.stringify(body), { status: 200 }))
const down = vi.fn(async () => {
  throw new TypeError('Failed to fetch')
})

function memoryStorage(initial: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(initial))
  return {
    get length() {
      return data.size
    },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, String(v)),
  }
}

const FALLBACK: PriceLevelTable = {
  source: 'test',
  generatedAt: '2026-12-14',
  levels: { PE: { level: 0.5, year: 2024 }, US: { level: 1, year: 2025 } },
}

const cacheWith = (fetchedAt: number) =>
  memoryStorage({ [PPP_CACHE_KEY]: JSON.stringify({ PE: { level: 0.51, year: 2025, fetchedAt } }) })

describe('fetchPriceLevel', () => {
  it('nivel = PPP / tipo de cambio del mismo año, el más reciente', async () => {
    expect(await fetchPriceLevel('PE', respond(PERU))).toEqual({ level: 0.515, year: 2025 })
  })

  it('usa el último año que tenga las dos series', async () => {
    const partial = [PERU[0], [row('PA.NUS.PPP', '2025', null), ...PERU_ROWS.slice(1)]]
    expect(await fetchPriceLevel('PE', respond(partial))).toEqual({ level: 0.477, year: 2024 })
  })

  it('pide los dos indicadores a la API del Banco Mundial', async () => {
    const fetchFn = respond(PERU)
    await fetchPriceLevel('PE', fetchFn)
    expect(fetchFn).toHaveBeenCalledWith(
      expect.stringContaining('api.worldbank.org/v2/country/PE/indicator/PA.NUS.PPP;PA.NUS.FCRF'),
      expect.anything(),
    )
  })

  it('EE. UU. es la referencia: nivel 1 sin llamar a la API', async () => {
    const fetchFn = respond(PERU)
    expect((await fetchPriceLevel('US', fetchFn)).level).toBe(1)
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('falla si el país no tiene datos o la respuesta es un error', async () => {
    await expect(fetchPriceLevel('VE', respond([{ page: 1 }, null]))).rejects.toThrow()
    await expect(fetchPriceLevel('PE', respond([{ message: 'error' }]))).rejects.toThrow()
  })
})

describe('loadPriceLevel (caché de 30 días)', () => {
  it('descarga, guarda y devuelve "fresh"', async () => {
    const storage = memoryStorage()
    expect(await loadPriceLevel('PE', { fallback: FALLBACK, fetchFn: respond(PERU), storage, now: NOW })).toEqual({
      level: 0.515,
      year: 2025,
      status: 'fresh',
    })
    expect(JSON.parse(storage.getItem(PPP_CACHE_KEY)!).PE).toEqual({ level: 0.515, year: 2025, fetchedAt: NOW })
  })

  it('con caché de menos de 30 días no usa la red', async () => {
    const fetchFn = respond(PERU)
    const result = await loadPriceLevel('PE', { fallback: FALLBACK, fetchFn, storage: cacheWith(NOW - 29 * DAY), now: NOW })
    expect(result).toEqual({ level: 0.51, year: 2025, status: 'fresh' })
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('con caché vencida vuelve a descargar', async () => {
    const fetchFn = respond(PERU)
    const result = await loadPriceLevel('PE', { fallback: FALLBACK, fetchFn, storage: cacheWith(NOW - PPP_TTL_MS), now: NOW })
    expect(fetchFn).toHaveBeenCalled()
    expect(result?.level).toBe(0.515)
  })

  it('si la API falla usa la caché vencida', async () => {
    const result = await loadPriceLevel('PE', { fallback: FALLBACK, fetchFn: down, storage: cacheWith(NOW - 90 * DAY), now: NOW })
    expect(result).toEqual({ level: 0.51, year: 2025, status: 'stale' })
  })

  it('sin red ni caché usa el JSON incluido en la app', async () => {
    const result = await loadPriceLevel('PE', { fallback: FALLBACK, fetchFn: down, storage: memoryStorage(), now: NOW })
    expect(result).toEqual({ level: 0.5, year: 2024, status: 'fallback' })
  })

  it('devuelve null si no hay datos de ese país en ningún lado', async () => {
    expect(await loadPriceLevel('VE', { fallback: FALLBACK, fetchFn: down, storage: memoryStorage(), now: NOW })).toBeNull()
  })

  it('ignora una caché corrupta', async () => {
    const storage = memoryStorage({ [PPP_CACHE_KEY]: '{"PE":{"level":-1}}' })
    const result = await loadPriceLevel('PE', { fallback: FALLBACK, fetchFn: respond(PERU), storage, now: NOW })
    expect(result?.status).toBe('fresh')
  })
})

describe('países', () => {
  it('nombra los países en español', () => {
    expect(countryName('PE')).toBe('Perú')
    expect(countryName('US')).toBe('Estados Unidos')
  })

  it('muestra primero los destacados y el resto ordenado por nombre', () => {
    const { featured, rest } = countryOptions(['DE', 'PE', 'US', 'BR', 'AL'])
    expect(featured.map((c) => c.code)).toEqual(['US', 'PE', 'DE'])
    expect(rest.map((c) => c.name)).toEqual(['Albania', 'Brasil'])
  })
})
