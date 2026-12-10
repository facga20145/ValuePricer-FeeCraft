import { describe, expect, it, vi } from 'vitest'
import { FALLBACK_RATES } from './fallbackRates'
import {
  currencyApi,
  exchangeRateApi,
  fetchRates,
  frankfurter,
  loadRates,
  RATES_CACHE_KEY,
  RATES_TTL_MS,
  readRatesCache,
  type RatesSnapshot,
} from './rates'

const NOW = Date.UTC(2026, 11, 10, 12)
const HOUR = 60 * 60 * 1000

const RESPONSES: Record<string, unknown> = {
  'api.frankfurter.app': { amount: 1, base: 'USD', date: '2026-12-09', rates: { EUR: 0.91912, MXN: 19.796 } },
  'open.er-api.com': {
    result: 'success',
    time_last_update_unix: Date.UTC(2026, 11, 10) / 1000,
    rates: { USD: 1, EUR: 0.919, MXN: 19.77, PEN: 3.4657, COP: 3497.85, ARS: 1624.43, CLP: 1027.86 },
  },
  'cdn.jsdelivr.net': {
    date: '2026-12-08',
    usd: { eur: 0.92, mxn: 19.8, pen: 3.4, cop: 3400, ars: 1600, clp: 1000 },
  },
}

/** fetch falso: responde según el host; los hosts en `down` fallan. */
function fakeFetch(down: string[] = []) {
  return vi.fn(async (url: string) => {
    const host = new URL(url).host
    if (down.includes(host)) throw new TypeError('Failed to fetch')
    const body = RESPONSES[host]
    if (!body) return new Response('not found', { status: 404 })
    return new Response(JSON.stringify(body), { status: 200 })
  })
}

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

const cachedSnapshot = (fetchedAt: number, rates: RatesSnapshot['rates'] = { PEN: 3.5, EUR: 0.9 }): RatesSnapshot => ({
  rates,
  date: '2026-12-01',
  fetchedAt,
  sources: ['cache'],
})

const withCache = (snapshot: RatesSnapshot) => memoryStorage({ [RATES_CACHE_KEY]: JSON.stringify(snapshot) })

describe('proveedores', () => {
  it('Frankfurter aporta EUR y MXN con la fecha del BCE', async () => {
    expect(await frankfurter.fetch(fakeFetch())).toEqual({
      rates: { EUR: 0.91912, MXN: 19.796 },
      date: '2026-12-09',
      source: 'Frankfurter (BCE)',
    })
  })

  it('ExchangeRate-API aporta las monedas que faltan en Frankfurter', async () => {
    const result = await exchangeRateApi.fetch(fakeFetch())
    expect(result.rates).toMatchObject({ PEN: 3.4657, COP: 3497.85, ARS: 1624.43, CLP: 1027.86 })
    expect(result.date).toBe('2026-12-10')
  })

  it('currency-api usa claves en minúscula', async () => {
    expect((await currencyApi.fetch(fakeFetch())).rates).toMatchObject({ PEN: 3.4, CLP: 1000 })
  })

  it('rechaza respuestas con formato inesperado', async () => {
    const bad = vi.fn(async () => new Response(JSON.stringify({ result: 'error' }), { status: 200 }))
    await expect(exchangeRateApi.fetch(bad)).rejects.toThrow()
  })
})

describe('fetchRates', () => {
  it('toma EUR/MXN de Frankfurter y el resto de ExchangeRate-API', async () => {
    const snapshot = await fetchRates(fakeFetch(), NOW)
    expect(snapshot.rates).toEqual({ EUR: 0.91912, MXN: 19.796, PEN: 3.4657, COP: 3497.85, ARS: 1624.43, CLP: 1027.86 })
    expect(snapshot.sources).toEqual(['Frankfurter (BCE)', 'ExchangeRate-API'])
    expect(snapshot.date).toBe('2026-12-09') // la más antigua de las usadas
    expect(snapshot.fetchedAt).toBe(NOW)
  })

  it('si Frankfurter falla, EUR/MXN salen del siguiente proveedor', async () => {
    const snapshot = await fetchRates(fakeFetch(['api.frankfurter.app']), NOW)
    expect(snapshot.rates.EUR).toBe(0.919)
    expect(snapshot.sources).toEqual(['ExchangeRate-API'])
  })

  it('si fallan los dos primeros, usa currency-api', async () => {
    const snapshot = await fetchRates(fakeFetch(['api.frankfurter.app', 'open.er-api.com']), NOW)
    expect(snapshot.rates.PEN).toBe(3.4)
    expect(snapshot.date).toBe('2026-12-08')
  })

  it('lanza error si ningún proveedor responde', async () => {
    await expect(
      fetchRates(fakeFetch(['api.frankfurter.app', 'open.er-api.com', 'cdn.jsdelivr.net']), NOW),
    ).rejects.toThrow()
  })
})

describe('loadRates (caché de 12 h)', () => {
  it('sin caché descarga, guarda y devuelve "fresh"', async () => {
    const storage = memoryStorage()
    const fetchFn = fakeFetch()
    const { snapshot, status } = await loadRates({ fetchFn, storage, now: NOW })
    expect(status).toBe('fresh')
    expect(snapshot.rates.PEN).toBe(3.4657)
    expect(readRatesCache(storage)).toEqual(snapshot)
  })

  it('con caché de menos de 12 h no usa la red', async () => {
    const fetchFn = fakeFetch()
    const cached = cachedSnapshot(NOW - 11 * HOUR)
    const result = await loadRates({ fetchFn, storage: withCache(cached), now: NOW })
    expect(result).toEqual({ snapshot: cached, status: 'fresh' })
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('con caché vencida vuelve a descargar', async () => {
    const fetchFn = fakeFetch()
    const result = await loadRates({ fetchFn, storage: withCache(cachedSnapshot(NOW - RATES_TTL_MS)), now: NOW })
    expect(fetchFn).toHaveBeenCalled()
    expect(result.snapshot.fetchedAt).toBe(NOW)
  })

  it('si la API falla usa la caché vencida y la marca "stale"', async () => {
    const cached = cachedSnapshot(NOW - 48 * HOUR)
    const down = fakeFetch(['api.frankfurter.app', 'open.er-api.com', 'cdn.jsdelivr.net'])
    expect(await loadRates({ fetchFn: down, storage: withCache(cached), now: NOW })).toEqual({
      snapshot: cached,
      status: 'stale',
    })
  })

  it('sin red ni caché usa los valores incluidos en la app', async () => {
    const down = fakeFetch(['api.frankfurter.app', 'open.er-api.com', 'cdn.jsdelivr.net'])
    expect(await loadRates({ fetchFn: down, storage: memoryStorage(), now: NOW })).toEqual({
      snapshot: FALLBACK_RATES,
      status: 'fallback',
    })
  })

  it('completa con la caché las monedas que no se pudieron descargar, con la fecha más antigua', async () => {
    const cached = cachedSnapshot(NOW - 24 * HOUR, { PEN: 3.5, CLP: 1000 })
    const onlyFrankfurter = fakeFetch(['open.er-api.com', 'cdn.jsdelivr.net'])
    const { snapshot } = await loadRates({ fetchFn: onlyFrankfurter, storage: withCache(cached), now: NOW })
    expect(snapshot.rates).toEqual({ EUR: 0.91912, MXN: 19.796, PEN: 3.5, CLP: 1000 })
    expect(snapshot.date).toBe('2026-12-01')
  })

  it('ignora una caché corrupta', async () => {
    const storage = memoryStorage({ [RATES_CACHE_KEY]: '{"rates":{"PEN":-1}}' })
    expect(readRatesCache(storage)).toBeNull()
    expect((await loadRates({ fetchFn: fakeFetch(), storage, now: NOW })).status).toBe('fresh')
  })

  it('los valores de respaldo cubren todas las monedas', () => {
    expect(Object.keys(FALLBACK_RATES.rates).sort()).toEqual(['ARS', 'CLP', 'COP', 'EUR', 'MXN', 'PEN'])
  })
})
