import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PROJECT_TYPES } from '../data/projectTypes'
import type { CalculatorState } from '../types'
import { clearHistory, getHistory, isLatestQuote, saveQuote } from './storage'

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
})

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

  it('conserva solo las 5 más recientes', () => {
    for (let h = 1; h <= 7; h++) saveQuote(state(h), h)
    expect(getHistory().map((q) => q.state.estimatedHours)).toEqual([7, 6, 5, 4, 3])
  })

  it('genera ids únicos', () => {
    for (let h = 1; h <= 5; h++) saveQuote(state(h), h)
    expect(new Set(getHistory().map((q) => q.id)).size).toBe(5)
  })

  it('lee el formato que ya existe en los navegadores de los usuarios', () => {
    const legacy = [{ id: '1712345678901', date: '4/12/2026', projectName: 'Landing Page', suggestedPrice: 3007, state: state() }]
    localStorage.setItem(KEY, JSON.stringify(legacy))
    expect(getHistory()).toEqual(legacy)
  })

  it('devuelve [] con JSON corrupto o que no es un array', () => {
    localStorage.setItem(KEY, '{no es json')
    expect(getHistory()).toEqual([])
    localStorage.setItem(KEY, '{"a":1}')
    expect(getHistory()).toEqual([])
  })

  it('descarta solo las entradas inválidas', () => {
    const valid = { id: '1', date: 'x', projectName: 'Landing Page', suggestedPrice: 1, state: state() }
    const invalid = { ...valid, id: '2', state: { ...state(), valueLevers: { businessImpact: 9 } } }
    localStorage.setItem(KEY, JSON.stringify([valid, invalid, null, 'texto']))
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
})
