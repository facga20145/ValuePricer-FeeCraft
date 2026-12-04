import { describe, expect, it } from 'vitest'
import { PROJECT_TYPES } from '../data/projectTypes'
import type { CalculatorState } from '../types'
import { buildBreakdown, buildProposalText, negotiationStats, priceFromState } from './quote'

const state: CalculatorState = {
  projectType: PROJECT_TYPES[0],
  estimatedHours: 40,
  riskBuffer: 20,
  valueLevers: { businessImpact: 3, urgency: 2, exclusivity: 3, strategicValue: 3 },
}

describe('priceFromState', () => {
  it('devuelve null sin tipo de proyecto o sin horas', () => {
    expect(priceFromState({ ...state, projectType: null })).toBeNull()
    expect(priceFromState({ ...state, estimatedHours: 0 })).toBeNull()
  })

  it('usa la tarifa del tipo de proyecto', () => {
    expect(priceFromState(state)!.baseHourlyRate).toBe(35)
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

  it('un ajuste negativo no lleva "+"', () => {
    const low = priceFromState({
      ...state,
      valueLevers: { businessImpact: 1, urgency: 1, exclusivity: 1, strategicValue: 1 },
    })!
    expect(buildBreakdown(low)[1].amount).toBe('-$336')
  })

  it('genera el texto copiable', () => {
    expect(buildProposalText('Landing Page', 20, result)).toBe(
      [
        'Cotización — Landing Page',
        '',
        'Precio sugerido: $3,007',
        'Rango: $2,556 — $3,458',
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

  it('calcula la posición en el rango y el margen protegido', () => {
    const { positionPercent, marginProtected } = negotiationStats(result)
    expect(positionPercent).toBeCloseTo(((3007 - 2556) / (3458 - 2556)) * 100)
    expect(marginProtected).toBe(15)
  })

  it('no divide por cero si el rango está vacío', () => {
    expect(negotiationStats({ ...result, suggestedPrice: 0, minPrice: 0, maxPrice: 0 })).toEqual({
      positionPercent: 50,
      marginProtected: 15,
    })
  })
})
