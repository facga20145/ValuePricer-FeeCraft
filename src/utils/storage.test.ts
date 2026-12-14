import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PROJECT_TYPES } from '../data/projectTypes'
import { defaultPackages } from '../data/packages'
import type { CalculatorState } from '../types'
import { BASE_EXCHANGE_RATE } from '../currency/money'
import { DEFAULT_TAX_CONFIG } from '../data/taxPresets'
import { DEFAULT_PPP_CONFIG } from '../ppp/priceLevels'
import {
  clearHistory,
  exportHistoryJson,
  getHistory,
  importHistoryJson,
  isLatestQuote,
  MAX_HISTORY,
  QUOTE_VERSION,
  removeQuote,
  saveQuote,
} from './storage'

const KEY = 'feecraft_history'

function createMemoryStorage(): Storage {
  const data = new Map<string, string>()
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

const state = (hours = 40): CalculatorState => ({
  projectType: PROJECT_TYPES[0],
  estimatedHours: hours,
  riskBuffer: 20,
  valueLevers: { businessImpact: 3, urgency: 2, exclusivity: 3, strategicValue: 3 },
  clientValue: null,
  valueShare: 15,
  packages: defaultPackages('landing'),
  exchangeRate: BASE_EXCHANGE_RATE,
  tax: DEFAULT_TAX_CONFIG,
  ppp: DEFAULT_PPP_CONFIG,
})

/** Estado tal como lo guardaba la v1 (sin clientValue, valueShare ni paquetes). */
const v1State = (hours = 40) => {
  const s: Partial<CalculatorState> = state(hours)
  delete s.clientValue
  delete s.valueShare
  delete s.packages
  delete s.exchangeRate
  delete s.tax
  delete s.ppp
  return s
}

const meta = { id: '1712345678901', date: '4/12/2026', projectName: 'Landing Page', suggestedPrice: 3007 }

beforeEach(() => {
  vi.stubGlobal('localStorage', createMemoryStorage())
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('historial', () => {
  it('guarda y lee una cotización', () => {
    saveQuote(state(), 3007)
    const [quote] = getHistory()
    expect(quote.projectName).toBe('Landing Page')
    expect(quote.suggestedPrice).toBe(3007)
    expect(quote.state).toEqual(state())
  })

  it('no duplica si se guarda dos veces la misma cotización', () => {
    saveQuote(state(), 3007)
    saveQuote(state(), 3007)
    expect(getHistory()).toHaveLength(1)
  })

  it('isLatestQuote detecta si el estado actual ya está guardado', () => {
    const history = saveQuote(state(), 3007)
    expect(isLatestQuote(history, state())).toBe(true)
    expect(isLatestQuote(history, state(41))).toBe(false)
    expect(isLatestQuote([], state())).toBe(false)
  })

  it('conserva solo las 20 más recientes', () => {
    expect(MAX_HISTORY).toBe(20)
    for (let h = 1; h <= 23; h++) saveQuote(state(h), h)
    const hours = getHistory().map((q) => q.state.estimatedHours)
    expect(hours).toHaveLength(20)
    expect(hours[0]).toBe(23)
    expect(hours.at(-1)).toBe(4)
  })

  it('guarda la fecha ISO de creación', () => {
    saveQuote(state(), 3007)
    expect(new Date(getHistory()[0].createdAt!).getTime()).not.toBeNaN()
  })

  it('elimina una cotización por id', () => {
    saveQuote(state(1), 1)
    saveQuote(state(2), 2)
    const [latest, older] = getHistory()
    expect(removeQuote(latest.id).map((q) => q.id)).toEqual([older.id])
    expect(getHistory().map((q) => q.id)).toEqual([older.id])
  })

  it('genera ids únicos', () => {
    for (let h = 1; h <= 5; h++) saveQuote(state(h), h)
    expect(new Set(getHistory().map((q) => q.id)).size).toBe(5)
  })

  it('guarda con el número de versión actual', () => {
    saveQuote(state(), 3007)
    const raw = JSON.parse(localStorage.getItem(KEY)!)
    expect(raw[0].version).toBe(QUOTE_VERSION)
    expect(raw[0].state.packages).toEqual(state().packages)
  })

  it('migra el formato v1 que ya existe en los navegadores sin perder datos', () => {
    localStorage.setItem(KEY, JSON.stringify([{ ...meta, state: v1State() }]))
    expect(getHistory()).toEqual([{ ...meta, version: QUOTE_VERSION, state: state() }])
  })

  it('la migración usa los entregables del tipo de proyecto guardado', () => {
    const ecommerce = { ...v1State(), projectType: PROJECT_TYPES[1] }
    localStorage.setItem(KEY, JSON.stringify([{ ...meta, projectName: 'E-commerce', state: ecommerce }]))
    expect(getHistory()[0].state.packages).toEqual(defaultPackages('ecommerce'))
  })

  it('conserva clientValue y valueShare de cotizaciones v1 que ya los tenían', () => {
    const v1WithValue = { ...v1State(), clientValue: 50000, valueShare: 20 }
    localStorage.setItem(KEY, JSON.stringify([{ ...meta, state: v1WithValue }]))
    expect(getHistory()[0].state).toMatchObject({ clientValue: 50000, valueShare: 20 })
  })

  it('lee una mezcla de v1, v2, v3 y v4 manteniendo el orden', () => {
    const v2State: Partial<CalculatorState> = state(15)
    delete v2State.exchangeRate
    delete v2State.tax
    delete v2State.ppp
    const v3State: Partial<CalculatorState> = { ...state(10), tax: { ...DEFAULT_TAX_CONFIG, enabled: true } }
    delete v3State.ppp
    localStorage.setItem(
      KEY,
      JSON.stringify([
        { ...meta, id: 'v4', version: 4, state: state(5) },
        { ...meta, id: 'v3', version: 3, state: v3State },
        { ...meta, id: 'v2', version: 2, state: v2State },
        { ...meta, id: 'v1', state: v1State(20) },
      ]),
    )
    expect(getHistory().map((q) => [q.id, q.version, q.state.estimatedHours])).toEqual([
      ['v4', QUOTE_VERSION, 5],
      ['v3', QUOTE_VERSION, 10],
      ['v2', QUOTE_VERSION, 15],
      ['v1', QUOTE_VERSION, 20],
    ])
  })

  it('la migración no reescribe localStorage hasta el próximo guardado', () => {
    const raw = JSON.stringify([{ ...meta, state: v1State() }])
    localStorage.setItem(KEY, raw)
    getHistory()
    expect(localStorage.getItem(KEY)).toBe(raw)
    saveQuote(state(41), 1)
    expect(JSON.parse(localStorage.getItem(KEY)!).map((q: { version: number }) => q.version)).toEqual([QUOTE_VERSION, QUOTE_VERSION])
  })

  it('las cotizaciones v3 se migran sin ajuste por país y conservan moneda e impuestos', () => {
    const v3State: Partial<CalculatorState> = {
      ...state(),
      exchangeRate: { currency: 'PEN', rate: 3.47, date: '2026-12-14' },
      tax: { ...DEFAULT_TAX_CONFIG, enabled: true },
    }
    delete v3State.ppp
    localStorage.setItem(KEY, JSON.stringify([{ ...meta, version: 3, state: v3State }]))
    expect(getHistory()[0].state).toEqual({ ...v3State, ppp: DEFAULT_PPP_CONFIG })
  })

  it('guarda el ajuste por país con su dato congelado', () => {
    const ppp = { enabled: true, country: 'PE', priceLevel: 0.515, year: 2025 }
    saveQuote({ ...state(), ppp }, 2165)
    expect(getHistory()[0].state.ppp).toEqual(ppp)
  })

  it('descarta versiones desconocidas (futuras)', () => {
    localStorage.setItem(KEY, JSON.stringify([{ ...meta, version: 99, state: state() }]))
    expect(getHistory()).toEqual([])
  })

  it('compara estados sin depender del orden de las claves', () => {
    const history = saveQuote(state(), 3007)
    const s = state()
    const reordered: CalculatorState = {
      valueShare: s.valueShare,
      clientValue: s.clientValue,
      valueLevers: { exclusivity: 3, strategicValue: 3, urgency: 2, businessImpact: 3 },
      riskBuffer: s.riskBuffer,
      estimatedHours: s.estimatedHours,
      projectType: s.projectType,
      packages: s.packages,
      tax: s.tax,
      exchangeRate: s.exchangeRate,
      ppp: s.ppp,
    }
    expect(isLatestQuote(history, reordered)).toBe(true)
  })

  it('guarda el valor para el cliente', () => {
    saveQuote({ ...state(), clientValue: 50000, valueShare: 20 }, 10000)
    expect(getHistory()[0].state).toMatchObject({ clientValue: 50000, valueShare: 20 })
  })

  it('guarda los paquetes editados', () => {
    const packages = state().packages.map((p) => ({ ...p, multiplier: p.multiplier + 0.1, deliverables: ['Uno'] }))
    saveQuote({ ...state(), packages }, 3007)
    expect(getHistory()[0].state.packages).toEqual(packages)
  })

  it('devuelve [] con JSON corrupto o que no es un array', () => {
    localStorage.setItem(KEY, '{no es json')
    expect(getHistory()).toEqual([])
    localStorage.setItem(KEY, '{"a":1}')
    expect(getHistory()).toEqual([])
  })

  it('descarta solo las entradas inválidas', () => {
    const valid = { version: 2, id: '1', date: 'x', projectName: 'Landing Page', suggestedPrice: 1, state: state() }
    const badValue = { ...valid, id: '3', state: { ...state(), clientValue: -5 } }
    const invalid = { ...valid, id: '2', state: { ...state(), valueLevers: { businessImpact: 9 } } }
    const badPackages = { ...valid, id: '4', state: { ...state(), packages: [] } }
    localStorage.setItem(KEY, JSON.stringify([valid, invalid, badValue, badPackages, null, 'texto']))
    expect(getHistory().map((q) => q.id)).toEqual(['1'])
  })

  it('no lanza error si localStorage falla al escribir', () => {
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    expect(() => saveQuote(state(), 3007)).not.toThrow()
    expect(saveQuote(state(), 3007)).toHaveLength(1)
  })

  it('clearHistory borra todo', () => {
    saveQuote(state(), 3007)
    clearHistory()
    expect(getHistory()).toEqual([])
  })

  describe('exportar e importar JSON', () => {
    it('exporta con formato, versión y fecha', () => {
      saveQuote(state(), 3007)
      const data = JSON.parse(exportHistoryJson(getHistory(), new Date('2026-12-14T12:00:00Z')))
      expect(data).toMatchObject({ format: 'feecraft-history', version: QUOTE_VERSION, exportedAt: '2026-12-14T12:00:00.000Z' })
      expect(data.quotes).toEqual(getHistory())
    })

    it('importar lo exportado en otro navegador agrega las cotizaciones', () => {
      saveQuote(state(1), 1)
      saveQuote(state(2), 2)
      const json = exportHistoryJson(getHistory())
      clearHistory()
      saveQuote(state(3), 3)
      const result = importHistoryJson(json)
      expect(result).toMatchObject({ added: 2, skipped: 0, invalid: 0 })
      expect(result.history.map((q) => q.state.estimatedHours).sort()).toEqual([1, 2, 3])
      expect(getHistory()).toEqual(result.history)
    })

    it('no duplica cotizaciones que ya están (mismo id o mismo estado)', () => {
      saveQuote(state(1), 1)
      const json = exportHistoryJson(getHistory())
      expect(importHistoryJson(json)).toMatchObject({ added: 0, skipped: 1 })
      const sameStateOtherId = JSON.stringify([{ ...getHistory()[0], id: 'otro' }])
      expect(importHistoryJson(sameStateOtherId)).toMatchObject({ added: 0, skipped: 1 })
      expect(getHistory()).toHaveLength(1)
    })

    it('migra cotizaciones antiguas y cuenta las inválidas', () => {
      const result = importHistoryJson(JSON.stringify([{ ...meta, state: v1State() }, { basura: true }]))
      expect(result).toMatchObject({ added: 1, invalid: 1 })
      expect(result.history[0].version).toBe(QUOTE_VERSION)
    })

    it('ordena por fecha y respeta el máximo de 20', () => {
      const quotes = Array.from({ length: 25 }, (_, i) => ({
        ...meta,
        version: QUOTE_VERSION,
        id: `q${i}`,
        createdAt: new Date(Date.UTC(2026, 0, i + 1)).toISOString(),
        state: state(i + 1),
      }))
      const { history } = importHistoryJson(JSON.stringify(quotes))
      expect(history).toHaveLength(20)
      expect(history[0].id).toBe('q24')
      expect(history.at(-1)!.id).toBe('q5')
    })

    it('rechaza archivos que no son un historial', () => {
      expect(() => importHistoryJson('{no es json')).toThrow()
      expect(() => importHistoryJson('{"format":"otro","quotes":[]}')).toThrow()
      expect(() => importHistoryJson('[{"x":1}]')).toThrow()
    })
  })
})
