import { describe, expect, it } from 'vitest'
import { PROJECT_TYPES } from '../data/projectTypes'
import type { CalculatorState } from '../types'
import { BASE_EXCHANGE_RATE } from '../currency/money'
import { DEFAULT_TAX_CONFIG } from '../data/taxPresets'
import { DEFAULT_PPP_CONFIG } from '../ppp/priceLevels'
import { en } from '../i18n'
import {
  buildBreakdown,
  buildProposalText,
  describeExchangeRate,
  describeWarning,
  explainFactors,
  moneyFromState,
  negotiationStats,
  packagesFromState,
  priceFromState,
  projectTypeName,
  taxesFromState,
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
  exchangeRate: BASE_EXCHANGE_RATE,
  tax: DEFAULT_TAX_CONFIG,
  ppp: DEFAULT_PPP_CONFIG,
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

describe('cotización en otra moneda', () => {
  const plain = (s: string) => s.replace(new RegExp(`[${String.fromCharCode(0xa0, 0x202f)}]`, 'g'), ' ')
  const penRate = { currency: 'PEN' as const, rate: 3.465758, date: '2026-12-09' }
  const penState: CalculatorState = { ...state, exchangeRate: penRate }
  const money = moneyFromState(penState)
  const result = priceFromState(penState)!

  it('el precio en USD no cambia; solo se convierte al mostrarlo', () => {
    expect(result.suggestedPrice).toBe(3007)
    expect(plain(money.format(result.suggestedPrice))).toBe('S/ 10,422')
  })

  it('las líneas del desglose suman exactamente el precio convertido', () => {
    for (const clientValue of [null, 50000, 200000]) {
      const s = { ...penState, clientValue }
      const r = priceFromState(s)!
      const sum = buildBreakdown(r, { money }).reduce((acc, l) => acc + l.amountValue, 0)
      expect(sum).toBe(money.toLocal(r.suggestedPrice))
    }
  })

  it('interpreta el valor para el cliente en la moneda de la cotización', () => {
    // S/ 200,000 ≈ $57,707 → 15% ≈ $8,656
    const r = priceFromState({ ...penState, clientValue: 200000 })!
    expect(r.valuePrice).toBe(Math.round((200000 / 3.465758) * 0.15))
    expect(plain(buildBreakdown(r, { money })[2].label)).toBe('Precio por valor (15% de S/ 200,000/año)')
  })

  it('describe el tipo de cambio usado, con su fecha', () => {
    expect(describeExchangeRate(money)).toBe('1 USD = 3.4658 PEN (tipo de cambio del 09/12/2026)')
    expect(describeExchangeRate(moneyFromState(state))).toBeNull()
  })

  it('calcula los impuestos sobre el precio convertido', () => {
    const taxed = { ...penState, tax: { enabled: true, country: 'PE', vatRate: 18, withholdingRate: 8 } }
    expect(taxesFromState(taxed, result)).toEqual({
      subtotal: 10422,
      vat: 1876,
      totalForClient: 12298,
      withholding: 834,
      clientPays: 11464,
      freelancerNet: 9588,
      vatLabel: 'IGV',
      vatRate: 18,
      withholdingLabel: 'Retención 4ta categoría',
      withholdingRate: 8,
    })
    expect(taxesFromState(penState, result)).toBeNull()
  })

  it('el texto copiable incluye moneda, tipo de cambio e impuestos', () => {
    const taxed = { ...penState, tax: { enabled: true, country: 'PE', vatRate: 18, withholdingRate: 8 } }
    const text = plain(
      buildProposalText('Landing Page', 20, result, packagesFromState(taxed, result), {
        money,
        taxes: taxesFromState(taxed, result),
      }),
    )
    expect(text).toContain('Precio sugerido: S/ 10,422')
    expect(text).toContain('1 USD = 3.4658 PEN (tipo de cambio del 09/12/2026)')
    expect(text).toContain('Básico — S/ 7,815')
    expect(text).toContain('  • IGV (18%): S/ 1,876')
    expect(text).toContain('  • Retención 4ta categoría (8%): -S/ 834')
    expect(text).toContain('  • Neto a pagar: S/ 11,464')
  })
})

describe('ajuste por país', () => {
  const peru = { ...state, ppp: { enabled: true, country: 'PE', priceLevel: 0.515, year: 2025 } }
  const result = priceFromState(peru)!

  it('solo se aplica si está activado', () => {
    expect(result.suggestedPrice).toBe(2165)
    expect(priceFromState({ ...peru, ppp: { ...peru.ppp, enabled: false } })!.suggestedPrice).toBe(3007)
  })

  it('aparece en el desglose con el país y el factor', () => {
    expect(buildBreakdown(result, { country: 'PE' }).map(({ label, amount }) => [label, amount])).toEqual([
      ['48.0h × $35/h', '$1,680'],
      ['Multiplicador de valor (×1.79)', '+$1,327'],
      ['Ajuste por país (Perú) ×0.72', '-$842'],
    ])
  })

  it('explica el nivel de precios usado', () => {
    expect(explainFactors(result, { country: 'PE' }).at(-1)).toEqual({
      label: 'Ajuste por país (Perú) ×0.72 · precios al 52% de EE. UU.',
      percent: '-28%',
      amount: '-$842',
      direction: 'down',
    })
  })

  it('el desglose en soles sigue sumando exactamente', () => {
    const pen = { ...peru, exchangeRate: { currency: 'PEN' as const, rate: 3.465758, date: '2026-12-09' } }
    const r = priceFromState(pen)!
    const m = moneyFromState(pen)
    expect(buildBreakdown(r, { money: m, country: 'PE' }).reduce((acc, l) => acc + l.amountValue, 0)).toBe(m.toLocal(r.suggestedPrice))
  })

  it('el texto copiable incluye la línea del ajuste', () => {
    expect(buildProposalText('Landing Page', 20, result, packagesFromState(peru, result), { country: 'PE' })).toContain(
      '  • Ajuste por país (Perú) ×0.72: -$842',
    )
  })
})

describe('en inglés', () => {
  const peru = { ...state, ppp: { enabled: true, country: 'PE', priceLevel: 0.515, year: 2025 } }
  const result = priceFromState(peru)!
  const ctx = { t: en, country: 'PE' }

  it('traduce el desglose y los factores', () => {
    expect(buildBreakdown(result, ctx).map((l) => l.label)).toEqual([
      '48.0h × $35/h',
      'Value multiplier (×1.79)',
      'Country adjustment (Peru) ×0.72',
    ])
    expect(explainFactors(result, ctx)[1].label).toBe('Business impact · Balanced')
  })

  it('traduce advertencias, tipo de cambio y nombres de proyecto', () => {
    expect(describeWarning({ kind: 'rangeBelowFloor', floor: 1680, minPrice: 1657 }, { t: en })).toBe(
      "The low end of the range ($1,657) is below your profitability floor. Don't negotiate below $1,680.",
    )
    const pen = moneyFromState({ ...state, exchangeRate: { currency: 'PEN', rate: 3.465758, date: '2026-12-09' } })
    expect(describeExchangeRate(pen, en)).toBe('1 USD = 3.4658 PEN (exchange rate from 12/09/2026)')
    expect(projectTypeName(PROJECT_TYPES[4], en)).toBe('Consulting')
  })

  it('el texto copiable sale completo en inglés', () => {
    const taxed = { ...peru, tax: { enabled: true, country: 'PE', vatRate: 18, withholdingRate: 8 } }
    const text = buildProposalText('Landing Page', 20, result, packagesFromState(peru, result), {
      ...ctx,
      taxes: taxesFromState(taxed, result, { t: en }),
    })
    expect(text).toContain('Quote — Landing Page')
    expect(text).toContain('Suggested price: $2,165')
    expect(text).toContain('Basic — $1,624')
    expect(text).toContain('  • 4th-category withholding (8%): -$173')
    expect(text).toContain('Generated with ValuePricer · FeeCraft')
    expect(text).not.toMatch(/Cotización|Desglose|Retención/)
  })
})
