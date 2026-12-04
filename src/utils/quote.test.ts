import { describe, expect, it } from 'vitest'
import { PROJECT_TYPES } from '../data/projectTypes'
import type { CalculatorState } from '../types'
import {
  buildBreakdown,
  buildProposalText,
  describeWarning,
  explainFactors,
  negotiationStats,
  packagesFromState,
  priceFromState,
  valuePricingNote,
} from './quote'

const state: CalculatorState = {
  projectType: PROJECT_TYPES[0],
  estimatedHours: 40,
  riskBuffer: 20,
  valueLevers: { businessImpact: 3, urgency: 2, exclusivity: 3, strategicValue: 3 },
  clientValue: null,
  valueShare: 15,
  packages: [
    { tier: 'basic', multiplier: 0.75, deliverables: ['Diseño', ''] },
    { tier: 'recommended', multiplier: 1, deliverables: ['Diseño', 'Copy'] },
    { tier: 'premium', multiplier: 1.5, deliverables: ['Diseño', 'Copy', 'Soporte 30 días'] },
  ],
}

const allLevers = (level: 1 | 2 | 3 | 4 | 5) => ({
  businessImpact: level,
  urgency: level,
  exclusivity: level,
  strategicValue: level,
})

describe('priceFromState', () => {
  it('devuelve null sin tipo de proyecto o sin horas', () => {
    expect(priceFromState({ ...state, projectType: null })).toBeNull()
    expect(priceFromState({ ...state, estimatedHours: 0 })).toBeNull()
  })

  it('usa la tarifa del tipo de proyecto', () => {
    expect(priceFromState(state)!.baseHourlyRate).toBe(35)
  })

  it('pasa el valor para el cliente al motor', () => {
    expect(priceFromState({ ...state, clientValue: 50000, valueShare: 20 })!.suggestedPrice).toBe(10000)
  })
})

describe('textos de la cotización', () => {
  const result = priceFromState(state)!

  it('arma el desglose con el mismo formato que antes', () => {
    expect(buildBreakdown(result).map(({ label, amount }) => [label, amount])).toEqual([
      ['48.0h × $35/h', '$1,680'],
      ['Multiplicador de valor (×1.79)', '+$1,327'],
    ])
  })

  it('agrega la línea de precio por valor cuando se usa', () => {
    const withValue = priceFromState({ ...state, clientValue: 50000 })!
    expect(buildBreakdown(withValue).map(({ label, amount }) => [label, amount])).toEqual([
      ['48.0h × $35/h', '$1,680'],
      ['Multiplicador de valor (×1.79)', '+$1,327'],
      ['Precio por valor (15% de $50,000/año)', '+$4,493'],
    ])
  })

  it('un ajuste negativo no lleva "+"', () => {
    const low = priceFromState({ ...state, valueLevers: allLevers(1) })!
    expect(buildBreakdown(low)[1].amount).toBe('-$336')
  })

  it('calcula los paquetes a partir del precio sugerido', () => {
    expect(packagesFromState(state, result).map((p) => [p.tier, p.price, p.deliverables])).toEqual([
      ['basic', 2255, ['Diseño']],
      ['recommended', 3007, ['Diseño', 'Copy']],
      ['premium', 4511, ['Diseño', 'Copy', 'Soporte 30 días']],
    ])
  })

  it('genera el texto copiable con los tres paquetes', () => {
    expect(buildProposalText('Landing Page', 20, result, packagesFromState(state, result))).toBe(
      [
        'Cotización — Landing Page',
        '',
        'Precio sugerido: $3,007',
        'Rango: $2,556 — $3,458',
        '',
        'Opciones:',
        '',
        'Básico — $2,255',
        '  • Diseño',
        '',
        'Recomendado — $3,007',
        '  • Diseño',
        '  • Copy',
        '',
        'Premium — $4,511',
        '  • Diseño',
        '  • Copy',
        '  • Soporte 30 días',
        '',
        'Desglose:',
        '  • 48.0h × $35/h: $1,680',
        '  • Multiplicador de valor (×1.79): +$1,327',
        '',
        'Horas totales: 48.0h (incluye +20% buffer)',
        'Multiplicador de valor: ×1.79',
        '',
        'Generado con ValuePricer · FeeCraft',
      ].join('\n'),
    )
  })
})

describe('desglose explicativo', () => {
  it('describe cada factor en lenguaje simple', () => {
    expect(explainFactors(priceFromState(state)!)).toEqual([
      { label: 'Buffer de riesgo (+20% de horas)', percent: '+20%', amount: '+$280', direction: 'up' },
      // 0.35 × (3 − 1.364) × 0.55 = 31.5% del coste base ($1,680). Suman $1,327.
      { label: 'Impacto al negocio · Equilibrado', percent: '+32%', amount: '+$528', direction: 'up' },
      { label: 'Valor estratégico · Equilibrado', percent: '+27%', amount: '+$454', direction: 'up' },
      { label: 'Urgencia · Bajo', percent: '+7%', amount: '+$118', direction: 'up' },
      { label: 'Exclusividad · Equilibrado', percent: '+14%', amount: '+$227', direction: 'up' },
    ])
  })

  it('marca como "down" las palancas que bajan el precio', () => {
    const lines = explainFactors(priceFromState({ ...state, valueLevers: allLevers(1) })!)
    expect(lines.slice(1).every((l) => l.direction === 'down' && l.percent.startsWith('-'))).toBe(true)
  })

  it('explica cuándo el valor para el cliente no cambió el precio', () => {
    expect(valuePricingNote(priceFromState(state)!)).toBeNull()
    expect(valuePricingNote(priceFromState({ ...state, clientValue: 50000 })!)).toBeNull()
    expect(valuePricingNote(priceFromState({ ...state, clientValue: 10000 })!)).toBe(
      'El precio por valor ($1,500) es menor que el precio por esfuerzo, así que se mantiene $3,007.',
    )
  })

  it('redacta las advertencias del piso de rentabilidad', () => {
    expect(describeWarning({ kind: 'priceBelowFloor', floor: 1680, price: 1344 })).toBe(
      'El precio sugerido ($1,344) está por debajo de tu piso de rentabilidad ($1,680): no cubre tus horas con buffer.',
    )
    expect(describeWarning({ kind: 'rangeBelowFloor', floor: 1680, minPrice: 1657 })).toBe(
      'El extremo bajo del rango ($1,657) queda por debajo de tu piso de rentabilidad. No negocies por debajo de $1,680.',
    )
  })
})

describe('negotiationStats', () => {
  const result = priceFromState(state)!

  it('calcula la posición en el rango y el margen protegido', () => {
    const { positionPercent, marginProtected, floorPositionPercent } = negotiationStats(result)
    expect(positionPercent).toBeCloseTo(((3007 - 2556) / (3458 - 2556)) * 100)
    expect(marginProtected).toBe(15)
    expect(floorPositionPercent).toBeNull()
  })

  it('ubica el piso dentro del rango cuando el extremo bajo no lo cubre', () => {
    const r = priceFromState({
      ...state,
      valueLevers: { businessImpact: 2, strategicValue: 2, urgency: 1, exclusivity: 1 },
    })!
    expect(negotiationStats(r).floorPositionPercent).toBeCloseTo(((1680 - r.minPrice) / (r.maxPrice - r.minPrice)) * 100)
  })

  it('no divide por cero si el rango está vacío', () => {
    expect(negotiationStats({ ...result, suggestedPrice: 0, minPrice: 0, maxPrice: 0 })).toMatchObject({
      positionPercent: 50,
      marginProtected: 15,
    })
  })
})
