import { calculatePrice, NEGOTIATION_RANGE } from '../pricing'
import type { CalculatorState, PriceResult } from '../types'
import { formatCurrency, formatHours, formatRate, formatSignedCurrency } from './format'

/** Adapta el estado del wizard a la entrada del motor de precios. */
export function priceFromState(state: CalculatorState): PriceResult | null {
  if (!state.projectType) return null
  return calculatePrice({
    baseHourlyRate: state.projectType.baseHourlyRate,
    estimatedHours: state.estimatedHours,
    riskBuffer: state.riskBuffer,
    valueLevers: state.valueLevers,
  })
}

export interface BreakdownLine {
  label: string
  /** Monto ya formateado; los ajustes llevan signo. */
  amount: string
  isAdjustment: boolean
  amountValue: number
}

/** Líneas del desglose, compartidas por la UI, el PDF y el texto copiable. */
export function buildBreakdown(result: PriceResult): BreakdownLine[] {
  return [
    {
      label: `${formatHours(result.totalHours)} × ${formatRate(result.baseHourlyRate)}`,
      amount: formatCurrency(result.basePrice),
      isAdjustment: false,
      amountValue: result.basePrice,
    },
    {
      label: `Multiplicador de valor (×${result.valueMultiplier})`,
      amount: formatSignedCurrency(result.valueAdjustment),
      isAdjustment: true,
      amountValue: result.valueAdjustment,
    },
  ]
}

/**
 * Posición del precio sugerido dentro del rango (0–100) y % que se puede
 * bajar sin salir de él. Se calcula sobre los montos redondeados.
 */
export function negotiationStats(result: PriceResult) {
  const { suggestedPrice, minPrice, maxPrice } = result
  const span = maxPrice - minPrice
  return {
    positionPercent: span > 0 ? ((suggestedPrice - minPrice) / span) * 100 : 50,
    marginProtected:
      suggestedPrice > 0
        ? Math.round(((suggestedPrice - minPrice) / suggestedPrice) * 100)
        : Math.round(NEGOTIATION_RANGE * 100),
  }
}

export function buildProposalText(projectName: string, riskBuffer: number, result: PriceResult): string {
  return [
    `Cotización — ${projectName}`,
    ``,
    `Precio sugerido: ${formatCurrency(result.suggestedPrice)}`,
    `Rango: ${formatCurrency(result.minPrice)} — ${formatCurrency(result.maxPrice)}`,
    ``,
    `Desglose:`,
    ...buildBreakdown(result).map((line) => `  • ${line.label}: ${line.amount}`),
    ``,
    `Horas totales: ${formatHours(result.totalHours)} (incluye +${riskBuffer}% buffer)`,
    `Multiplicador de valor: ×${result.valueMultiplier}`,
    ``,
    `Generado con ValuePricer · FeeCraft`,
  ].join('\n')
}
