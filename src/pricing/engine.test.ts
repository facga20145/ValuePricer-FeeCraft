import { describe, expect, it } from 'vitest'
import {
  BASE_HOURLY_RATES,
  LEVER_LEVELS,
  MULTIPLIER_MAX,
  MULTIPLIER_MIN,
  PPP_FACTOR_MAX,
  PPP_FACTOR_MIN,
  RISK_BUFFER_OPTIONS,
} from './constants'
import { calculatePrice, computePppFactor, computeTotalHours, computeValueMultiplier } from './engine'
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
    const fields = ['basePrice', 'valueMultiplier', 'suggestedPrice', 'minPrice', 'maxPrice'] as const
    const mismatches: unknown[] = []
    let checked = 0

    for (const rate of rates)
      for (const estimatedHours of hoursList)
        for (const riskBuffer of RISK_BUFFER_OPTIONS)
          for (const valueLevers of ALL_LEVER_COMBOS) {
            const result = calculatePrice({ baseHourlyRate: rate, estimatedHours, riskBuffer, valueLevers })
            const legacy = legacyCalculatePrice(rate, estimatedHours, riskBuffer, valueLevers)
            if (!result || fields.some((f) => result[f] !== legacy[f])) {
              mismatches.push({ rate, estimatedHours, riskBuffer, valueLevers, result, legacy })
            }
            checked++
          }

    expect(mismatches.slice(0, 5)).toEqual([])
    expect(checked).toBe(6 * 9 * 5 * 625)
  }, 60_000)
})

describe('cálculo base', () => {
  it('calcula un caso conocido paso a paso', () => {
    // 40h × 1.2 = 48h · 48 × $35 = $1680 · score 2.8 → ×1.79 · 1680 × 1.79 = 3007.2
    expect(calculatePrice(input())).toMatchObject({
      totalHours: 48,
      baseHourlyRate: 35,
      basePrice: 1680,
      valueMultiplier: 1.79,
      valueAdjustment: 1327,
      effortPrice: 3007,
      valuePrice: null,
      pricingMethod: 'effort',
      suggestedPrice: 3007,
      minPrice: 2556,
      maxPrice: 3458,
      profitabilityFloor: 1680,
      warnings: [],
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

  it('nunca devuelve NaN en ningún campo numérico', () => {
    for (const valueLevers of ALL_LEVER_COMBOS) {
      const r = calculatePrice(input({ estimatedHours: 1, valueLevers }))!
      for (const value of Object.values(r)) if (typeof value === 'number') expect(Number.isFinite(value)).toBe(true)
      for (const f of r.factors) expect(Number.isFinite(f.amount) && Number.isFinite(f.percent)).toBe(true)
    }
  })

  it.each([-1, NaN, Infinity])('devuelve null con valor para el cliente inválido (%s)', (clientValue) => {
    expect(calculatePrice(input({ clientValue }))).toBeNull()
  })

  it.each([4, 31, NaN])('devuelve null con % del valor fuera de 5–30 (%s)', (valueShare) => {
    expect(calculatePrice(input({ clientValue: 50000, valueShare }))).toBeNull()
  })
})

describe('precio por valor', () => {
  it('sin valor para el cliente, no cambia nada', () => {
    for (const clientValue of [undefined, null, 0]) {
      const r = calculatePrice(input({ clientValue }))!
      expect(r.valuePrice).toBeNull()
      expect(r.pricingMethod).toBe('effort')
      expect(r.suggestedPrice).toBe(r.effortPrice)
    }
  })

  it('es el % configurado del valor anual (15% por defecto)', () => {
    expect(calculatePrice(input({ clientValue: 50000 }))!.valuePrice).toBe(7500)
    expect(calculatePrice(input({ clientValue: 50000, valueShare: 10 }))!.valuePrice).toBe(5000)
    expect(calculatePrice(input({ clientValue: 50000, valueShare: 20 }))!.valuePrice).toBe(10000)
  })

  it('estrategia "max": usa el precio por valor si es mayor', () => {
    const r = calculatePrice(input({ clientValue: 50000 }))!
    expect(r.pricingMethod).toBe('value')
    expect(r.suggestedPrice).toBe(7500)
    expect(r.minPrice).toBe(Math.round(7500 * 0.85))
    expect(r.maxPrice).toBe(Math.round(7500 * 1.15))
  })

  it('estrategia "max": mantiene el precio por esfuerzo si el valor es menor', () => {
    const r = calculatePrice(input({ clientValue: 10000 }))!
    expect(r.valuePrice).toBe(1500)
    expect(r.pricingMethod).toBe('effort')
    expect(r.suggestedPrice).toBe(r.effortPrice)
  })

  it('estrategia "max": el valor para el cliente nunca baja el precio', () => {
    for (const clientValue of [1, 1000, 20000, 1e6]) {
      expect(calculatePrice(input({ clientValue }))!.suggestedPrice).toBeGreaterThanOrEqual(3007)
    }
  })

  it('estrategia "weighted": promedia ambos precios', () => {
    const r = calculatePrice(input({ clientValue: 50000 }), { strategy: 'weighted' })!
    expect(r.pricingMethod).toBe('blended')
    expect(r.suggestedPrice).toBe(Math.round((7500 + 3007) / 2))
  })
})

describe('piso de rentabilidad', () => {
  it('es horas × tarifa × (1 + buffer)', () => {
    expect(calculatePrice(input())!.profitabilityFloor).toBe(Math.round(40 * 1.2 * 35))
    expect(calculatePrice(input({ riskBuffer: 0 }))!.profitabilityFloor).toBe(40 * 35)
  })

  it('avisa si el precio sugerido queda por debajo del piso (multiplicador < 1)', () => {
    const r = calculatePrice(input({ valueLevers: levers(1, 1, 1, 1) }))!
    expect(r.warnings).toEqual([{ kind: 'priceBelowFloor', floor: 1680, price: 1344 }])
  })

  it('avisa si solo el extremo bajo del rango queda por debajo del piso', () => {
    // ×1.16: precio 1949 ≥ piso 1680, pero 1949 × 0.85 = 1657 < 1680
    const r = calculatePrice(input({ valueLevers: levers(2, 2, 1, 1) }))!
    expect(r.valueMultiplier).toBe(1.16)
    expect(r.suggestedPrice).toBe(1949)
    expect(r.warnings).toEqual([{ kind: 'rangeBelowFloor', floor: 1680, minPrice: r.minPrice }])
  })

  it('no avisa cuando todo el rango cubre el piso', () => {
    expect(calculatePrice(input())!.warnings).toEqual([])
  })

  it('el precio por valor puede sacar el precio de debajo del piso', () => {
    const r = calculatePrice(input({ valueLevers: levers(1, 1, 1, 1), clientValue: 50000 }))!
    expect(r.warnings).toEqual([])
  })

  it('las advertencias coinciden con la definición en todas las combinaciones', () => {
    for (const valueLevers of ALL_LEVER_COMBOS) {
      const r = calculatePrice(input({ valueLevers }))!
      const kinds = r.warnings.map((w) => w.kind)
      if (r.suggestedPrice < r.profitabilityFloor) expect(kinds).toEqual(['priceBelowFloor'])
      else if (r.minPrice < r.profitabilityFloor) expect(kinds).toEqual(['rangeBelowFloor'])
      else expect(kinds).toEqual([])
    }
  })
})

describe('desglose explicativo', () => {
  const leverFactors = (r: NonNullable<ReturnType<typeof calculatePrice>>) =>
    r.factors.filter((f) => f.kind === 'lever')

  it('incluye buffer y las 4 palancas, en ese orden', () => {
    expect(calculatePrice(input())!.factors.map((f) => (f.kind === 'lever' ? f.lever : f.kind))).toEqual([
      'riskBuffer',
      'businessImpact',
      'strategicValue',
      'urgency',
      'exclusivity',
    ])
  })

  it('omite el buffer cuando es 0%', () => {
    expect(calculatePrice(input({ riskBuffer: 0 }))!.factors.some((f) => f.kind === 'riskBuffer')).toBe(false)
  })

  it('el buffer explica la diferencia entre horas sin buffer y coste base', () => {
    const buffer = calculatePrice(input())!.factors[0]
    expect(buffer).toEqual({ kind: 'riskBuffer', bufferPercent: 20, percent: 20, amount: 1680 - 1400 })
  })

  it('los montos de las palancas suman exactamente el ajuste del multiplicador', () => {
    for (const valueLevers of ALL_LEVER_COMBOS) {
      const r = calculatePrice(input({ valueLevers }))!
      const sum = leverFactors(r).reduce((acc, f) => acc + f.amount, 0)
      expect(sum).toBe(r.valueAdjustment)
    }
  })

  it('los % de las palancas suman (multiplicador − 1) salvo el redondeo a 2 decimales', () => {
    for (const valueLevers of ALL_LEVER_COMBOS) {
      const r = calculatePrice(input({ valueLevers }))!
      const sum = leverFactors(r).reduce((acc, f) => acc + f.percent, 0)
      // round2 desvía el multiplicador hasta 0.005, es decir, 0.5 puntos porcentuales.
      expect(Math.abs(sum - (r.valueMultiplier - 1) * 100)).toBeLessThanOrEqual(0.5 + 1e-9)
    }
  })

  it('una palanca en 1 resta y en 2 o más suma', () => {
    const r = calculatePrice(input({ valueLevers: levers(1, 2, 5, 3) }))!
    const byLever = Object.fromEntries(leverFactors(r).map((f) => [f.lever, f.percent]))
    expect(byLever.businessImpact).toBeLessThan(0)
    expect(byLever.strategicValue).toBeGreaterThan(0)
    expect(byLever.urgency).toBeGreaterThan(byLever.strategicValue)
  })

  it('una urgencia máxima sube el precio ~40% del coste base', () => {
    // 0.20 × (5 − 1.364) × 0.55 = 0.40
    const urgency = leverFactors(calculatePrice(input())!).find((f) => f.lever === 'urgency')!
    const max = leverFactors(calculatePrice(input({ valueLevers: levers(3, 3, 5, 3) }))!).find(
      (f) => f.lever === 'urgency',
    )!
    expect(max.percent).toBeCloseTo(40, 0)
    expect(max.percent).toBeGreaterThan(urgency.percent)
  })

  it('agrega el precio por valor cuando cambia el precio', () => {
    const r = calculatePrice(input({ clientValue: 50000 }))!
    expect(r.factors.at(-1)).toEqual({
      kind: 'valuePricing',
      clientValue: 50000,
      valueShare: 15,
      percent: ((7500 - 3007) / 3007) * 100,
      amount: 7500 - 3007,
    })
  })

  it('no agrega el precio por valor si no cambió el precio', () => {
    const r = calculatePrice(input({ clientValue: 10000 }))!
    expect(r.factors.some((f) => f.kind === 'valuePricing')).toBe(false)
  })
})

describe('ajuste por país (PPP)', () => {
  it.each([
    [1, 1],
    [0.515, 0.72], // Perú
    [0.537, 0.73], // México
    [0.645, 0.8], // España
    [0.378, 0.61], // Colombia
    [1.12, 1.06], // Suiza
    [0.23, PPP_FACTOR_MIN], // India: tope inferior
    [2.5, PPP_FACTOR_MAX], // tope superior
  ])('nivel %f → factor ×%f', (level, factor) => {
    expect(computePppFactor(level)).toBe(factor)
  })

  it('sin nivel de precios el factor es 1', () => {
    expect(computePppFactor(undefined)).toBe(1)
    expect(computePppFactor(null)).toBe(1)
  })

  it('sin país no cambia ningún número', () => {
    const r = calculatePrice(input())!
    expect(r).toMatchObject({ locationFactor: 1, locationAdjustment: 0, effortPrice: 3007 })
    expect(r.factors.some((f) => f.kind === 'location')).toBe(false)
  })

  it('se aplica después del multiplicador: Perú baja $3,007 a $2,165', () => {
    const r = calculatePrice(input({ priceLevel: 0.515 }))!
    expect(r).toMatchObject({
      basePrice: 1680,
      valueAdjustment: 1327,
      locationFactor: 0.72,
      locationAdjustment: 2165 - 3007,
      effortPrice: 2165,
      suggestedPrice: 2165,
      minPrice: 1840,
      maxPrice: 2490,
    })
    expect(r.factors.find((f) => f.kind === 'location')).toEqual({
      kind: 'location',
      priceLevel: 0.515,
      factor: 0.72,
      percent: (0.72 - 1) * 100,
      amount: 2165 - 3007,
    })
  })

  it('el piso de rentabilidad no se ajusta y avisa si el país lo deja por debajo', () => {
    const r = calculatePrice(input({ priceLevel: 0.23, valueLevers: levers(1, 1, 1, 1) }))!
    expect(r.profitabilityFloor).toBe(1680)
    expect(r.warnings).toEqual([{ kind: 'priceBelowFloor', floor: 1680, price: r.suggestedPrice }])
  })

  it('no ajusta el precio por valor', () => {
    const r = calculatePrice(input({ priceLevel: 0.515, clientValue: 50000 }))!
    expect(r.valuePrice).toBe(7500)
    expect(r.suggestedPrice).toBe(7500)
    expect(r.factors.map((f) => f.kind).slice(-2)).toEqual(['location', 'valuePricing'])
  })

  it('los factores suman exactamente el precio sugerido', () => {
    for (const priceLevel of [0.23, 0.515, 0.8, 1.12]) {
      for (const valueLevers of [levers(1, 1, 1, 1), DEFAULT_LEVERS, levers(5, 5, 5, 5)]) {
        const r = calculatePrice(input({ priceLevel, valueLevers, clientValue: 20000 }))!
        const withoutBuffer = Math.round(48 / 1.2 * 35)
        const sum = r.factors.reduce((acc, f) => acc + f.amount, withoutBuffer)
        expect(sum).toBe(r.suggestedPrice)
      }
    }
  })

  it('rechaza niveles de precios no positivos', () => {
    expect(calculatePrice(input({ priceLevel: 0 }))).toBeNull()
    expect(calculatePrice(input({ priceLevel: -1 }))).toBeNull()
  })
})
