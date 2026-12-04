import { describe, expect, it } from 'vitest'
import {
  BASE_HOURLY_RATES,
  LEVER_LEVELS,
  MULTIPLIER_MAX,
  MULTIPLIER_MIN,
  RISK_BUFFER_OPTIONS,
} from './constants'
import { calculatePrice, computeTotalHours, computeValueMultiplier } from './engine'
import type { PricingInput, ValueLevers } from './types'

/** Copia literal de src/utils/calculator.ts antes del refactor (referencia). */
function legacyCalculatePrice(rate: number, estimatedHours: number, riskBuffer: number, levers: ValueLevers) {
  const { businessImpact, urgency, exclusivity, strategicValue } = levers
  const weightedScore = businessImpact * 0.35 + strategicValue * 0.30 + urgency * 0.20 + exclusivity * 0.15
  const valueMultiplier = Math.round((0.8 + ((weightedScore - 1) / 4) * 2.2) * 100) / 100
  const totalHours = estimatedHours * (1 + riskBuffer / 100)
  const basePrice = Math.round(totalHours * rate)
  const suggestedPrice = Math.round(basePrice * valueMultiplier)
  return {
    basePrice,
    valueMultiplier,
    suggestedPrice,
    minPrice: Math.round(suggestedPrice * 0.85),
    maxPrice: Math.round(suggestedPrice * 1.15),
  }
}

const levers = (b: number, s: number, u: number, e: number) =>
  ({ businessImpact: b, strategicValue: s, urgency: u, exclusivity: e }) as ValueLevers

const DEFAULT_LEVERS = levers(3, 3, 2, 3)

const input = (overrides: Partial<PricingInput> = {}): PricingInput => ({
  baseHourlyRate: 35,
  estimatedHours: 40,
  riskBuffer: 20,
  valueLevers: DEFAULT_LEVERS,
  ...overrides,
})

const ALL_LEVER_COMBOS = LEVER_LEVELS.flatMap((b) =>
  LEVER_LEVELS.flatMap((s) => LEVER_LEVELS.flatMap((u) => LEVER_LEVELS.map((e) => levers(b, s, u, e)))),
)

describe('equivalencia con la fórmula anterior', () => {
  it('da exactamente los mismos números en todas las combinaciones', () => {
    const rates = Object.values(BASE_HOURLY_RATES)
    const hoursList = [1, 7, 13, 20, 40, 80, 160, 333, 2000]
    let checked = 0

    for (const rate of rates)
      for (const estimatedHours of hoursList)
        for (const riskBuffer of RISK_BUFFER_OPTIONS)
          for (const valueLevers of ALL_LEVER_COMBOS) {
            const result = calculatePrice({ baseHourlyRate: rate, estimatedHours, riskBuffer, valueLevers })
            const legacy = legacyCalculatePrice(rate, estimatedHours, riskBuffer, valueLevers)
            expect(result).toMatchObject(legacy)
            checked++
          }

    expect(checked).toBe(6 * 9 * 5 * 625)
  })
})

describe('cálculo base', () => {
  it('calcula un caso conocido paso a paso', () => {
    // 40h × 1.2 = 48h · 48 × $35 = $1680 · score 2.8 → ×1.79 · 1680 × 1.79 = 3007.2
    expect(calculatePrice(input())).toEqual({
      totalHours: 48,
      baseHourlyRate: 35,
      basePrice: 1680,
      valueMultiplier: 1.79,
      valueAdjustment: 1327,
      suggestedPrice: 3007,
      minPrice: 2556,
      maxPrice: 3458,
    })
  })

  it('valueAdjustment es la diferencia entre el precio sugerido y el base', () => {
    const result = calculatePrice(input({ valueLevers: levers(1, 1, 1, 1) }))!
    expect(result.valueAdjustment).toBe(result.suggestedPrice - result.basePrice)
    expect(result.valueAdjustment).toBeLessThan(0)
  })

  it('acepta horas fraccionarias', () => {
    expect(calculatePrice(input({ estimatedHours: 2.5, riskBuffer: 0 }))!.basePrice).toBe(Math.round(2.5 * 35))
  })
})

describe('límites del multiplicador', () => {
  it('todas las palancas en 1 → ×0.8', () => {
    expect(computeValueMultiplier(levers(1, 1, 1, 1))).toBe(MULTIPLIER_MIN)
  })

  it('todas las palancas en 5 → ×3.0', () => {
    expect(computeValueMultiplier(levers(5, 5, 5, 5))).toBe(MULTIPLIER_MAX)
  })

  it('nunca sale de [0.8, 3.0] y tiene como mucho 2 decimales', () => {
    for (const combo of ALL_LEVER_COMBOS) {
      const m = computeValueMultiplier(combo)
      expect(m).toBeGreaterThanOrEqual(MULTIPLIER_MIN)
      expect(m).toBeLessThanOrEqual(MULTIPLIER_MAX)
      expect(Math.round(m * 100) / 100).toBe(m)
    }
  })

  it('subir una palanca nunca baja el multiplicador', () => {
    const keys = ['businessImpact', 'strategicValue', 'urgency', 'exclusivity'] as const
    for (const combo of ALL_LEVER_COMBOS)
      for (const key of keys) {
        if (combo[key] === 5) continue
        const higher = { ...combo, [key]: combo[key] + 1 } as ValueLevers
        expect(computeValueMultiplier(higher)).toBeGreaterThanOrEqual(computeValueMultiplier(combo))
      }
  })

  it('el impacto al negocio pesa más que la exclusividad', () => {
    expect(computeValueMultiplier(levers(5, 1, 1, 1))).toBeGreaterThan(computeValueMultiplier(levers(1, 1, 1, 5)))
  })
})

describe('buffer de riesgo (0% a 50%)', () => {
  it('0% no agrega horas', () => {
    expect(computeTotalHours(40, 0)).toBe(40)
    expect(calculatePrice(input({ riskBuffer: 0 }))!.totalHours).toBe(40)
  })

  it('50% agrega la mitad de las horas', () => {
    expect(calculatePrice(input({ riskBuffer: 50 }))!.totalHours).toBe(60)
  })

  it('acepta valores intermedios no listados en la UI', () => {
    expect(calculatePrice(input({ riskBuffer: 15 }))!.totalHours).toBeCloseTo(46)
  })

  it.each([-1, 50.01, 100])('rechaza buffer fuera de rango (%s)', (riskBuffer) => {
    expect(calculatePrice(input({ riskBuffer }))).toBeNull()
  })

  it('más buffer nunca baja el precio', () => {
    const prices = RISK_BUFFER_OPTIONS.map((riskBuffer) => calculatePrice(input({ riskBuffer }))!.suggestedPrice)
    expect(prices).toEqual([...prices].sort((a, b) => a - b))
  })
})

describe('rango de negociación (±15%)', () => {
  it('min y max son el 85% y el 115% del precio sugerido', () => {
    const r = calculatePrice(input())!
    expect(r.minPrice).toBe(Math.round(r.suggestedPrice * 0.85))
    expect(r.maxPrice).toBe(Math.round(r.suggestedPrice * 1.15))
  })

  it('el precio sugerido siempre queda dentro del rango', () => {
    for (const valueLevers of ALL_LEVER_COMBOS) {
      const r = calculatePrice(input({ valueLevers }))!
      expect(r.minPrice).toBeLessThanOrEqual(r.suggestedPrice)
      expect(r.maxPrice).toBeGreaterThanOrEqual(r.suggestedPrice)
    }
  })
})

describe('casos borde y validación', () => {
  it.each([
    ['0 horas', { estimatedHours: 0 }],
    ['horas negativas', { estimatedHours: -10 }],
    ['horas NaN', { estimatedHours: NaN }],
    ['horas Infinity', { estimatedHours: Infinity }],
    ['tarifa 0', { baseHourlyRate: 0 }],
    ['tarifa negativa', { baseHourlyRate: -35 }],
    ['tarifa NaN', { baseHourlyRate: NaN }],
    ['buffer NaN', { riskBuffer: NaN }],
  ])('devuelve null con %s', (_, overrides) => {
    expect(calculatePrice(input(overrides as Partial<PricingInput>))).toBeNull()
  })

  it.each([0, 6, 2.5, -1, NaN])('devuelve null con una palanca inválida (%s)', (level) => {
    const valueLevers = { ...DEFAULT_LEVERS, urgency: level } as unknown as ValueLevers
    expect(calculatePrice(input({ valueLevers }))).toBeNull()
  })

  it('devuelve null con entradas que no son objetos válidos', () => {
    expect(calculatePrice(null)).toBeNull()
    expect(calculatePrice(undefined)).toBeNull()
    expect(calculatePrice({})).toBeNull()
    expect(calculatePrice({ ...input(), estimatedHours: '40' })).toBeNull()
  })

  it('nunca devuelve NaN en ningún campo', () => {
    for (const valueLevers of ALL_LEVER_COMBOS) {
      const r = calculatePrice(input({ estimatedHours: 1, valueLevers }))!
      for (const value of Object.values(r)) expect(Number.isFinite(value)).toBe(true)
    }
  })
})
