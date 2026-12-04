import { calculatePrice, computePackages, NEGOTIATION_RANGE } from '../pricing'
import { LEVEL_LABEL, LEVER_LABEL } from '../data/levers'
import { PACKAGE_LABEL } from '../data/packages'
import type { CalculatorState, PackageQuote, PriceFactor, PriceResult, PriceWarning } from '../types'
import {
  formatCurrency,
  formatHours,
  formatRate,
  formatSignedCurrency,
  formatSignedPercent,
} from './format'

/** Adapta el estado del wizard a la entrada del motor de precios. */
export function priceFromState(state: CalculatorState): PriceResult | null {
  if (!state.projectType) return null
  return calculatePrice({
    baseHourlyRate: state.projectType.baseHourlyRate,
    estimatedHours: state.estimatedHours,
    riskBuffer: state.riskBuffer,
    valueLevers: state.valueLevers,
    clientValue: state.clientValue,
    valueShare: state.valueShare,
  })
}

/** Los tres paquetes con su precio, a partir del precio sugerido. */
export function packagesFromState(state: CalculatorState, result: PriceResult): PackageQuote[] {
  return computePackages(result.suggestedPrice, result.profitabilityFloor, state.packages)
}

export interface BreakdownLine {
  label: string
  /** Monto ya formateado; los ajustes llevan signo. */
  amount: string
  isAdjustment: boolean
  amountValue: number
}

function valuePricingLabel(clientValue: number, valueShare: number): string {
  return `Precio por valor (${valueShare}% de ${formatCurrency(clientValue)}/año)`
}

/** Líneas del desglose, compartidas por la UI, el PDF y el texto copiable. */
export function buildBreakdown(result: PriceResult): BreakdownLine[] {
  const lines: BreakdownLine[] = [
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

  const valueFactor = result.factors.find((f) => f.kind === 'valuePricing')
  if (valueFactor) {
    lines.push({
      label: valuePricingLabel(valueFactor.clientValue, valueFactor.valueShare),
      amount: formatSignedCurrency(valueFactor.amount),
      isAdjustment: true,
      amountValue: valueFactor.amount,
    })
  }

  return lines
}

export interface FactorLine {
  label: string
  /** "+18%" */
  percent: string
  /** "+$302" */
  amount: string
  direction: 'up' | 'down' | 'neutral'
}

function factorLabel(factor: PriceFactor): string {
  switch (factor.kind) {
    case 'riskBuffer':
      return `Buffer de riesgo (+${factor.bufferPercent}% de horas)`
    case 'lever':
      return `${LEVER_LABEL[factor.lever]} · ${LEVEL_LABEL[factor.level]}`
    case 'valuePricing':
      return valuePricingLabel(factor.clientValue, factor.valueShare)
  }
}

/** Desglose explicativo: qué subió o bajó el precio y en cuánto. */
export function explainFactors(result: PriceResult): FactorLine[] {
  return result.factors.map((factor) => ({
    label: factorLabel(factor),
    percent: formatSignedPercent(factor.percent),
    amount: formatSignedCurrency(factor.amount),
    direction: factor.amount > 0 ? 'up' : factor.amount < 0 ? 'down' : 'neutral',
  }))
}

/** Nota cuando se indicó valor para el cliente pero no superó al precio por esfuerzo. */
export function valuePricingNote(result: PriceResult): string | null {
  if (result.valuePrice === null || result.pricingMethod !== 'effort') return null
  return `El precio por valor (${formatCurrency(result.valuePrice)}) es menor que el precio por esfuerzo, así que se mantiene ${formatCurrency(result.effortPrice)}.`
}

export function describeWarning(warning: PriceWarning): string {
  switch (warning.kind) {
    case 'priceBelowFloor':
      return `El precio sugerido (${formatCurrency(warning.price)}) está por debajo de tu piso de rentabilidad (${formatCurrency(warning.floor)}): no cubre tus horas con buffer.`
    case 'rangeBelowFloor':
      return `El extremo bajo del rango (${formatCurrency(warning.minPrice)}) queda por debajo de tu piso de rentabilidad. No negocies por debajo de ${formatCurrency(warning.floor)}.`
  }
}

/**
 * Posición del precio sugerido dentro del rango (0–100) y % que se puede
 * bajar sin salir de él. Se calcula sobre los montos redondeados.
 */
export function negotiationStats(result: PriceResult) {
  const { suggestedPrice, minPrice, maxPrice, profitabilityFloor } = result
  const span = maxPrice - minPrice
  const toPosition = (price: number) => (span > 0 ? ((price - minPrice) / span) * 100 : 50)
  return {
    positionPercent: toPosition(suggestedPrice),
    /** Posición del piso dentro del rango, o null si queda fuera de él. */
    floorPositionPercent:
      profitabilityFloor > minPrice && profitabilityFloor <= maxPrice ? toPosition(profitabilityFloor) : null,
    marginProtected:
      suggestedPrice > 0
        ? Math.round(((suggestedPrice - minPrice) / suggestedPrice) * 100)
        : Math.round(NEGOTIATION_RANGE * 100),
  }
}

function packageLines(packages: PackageQuote[]): string[] {
  return packages.flatMap((pkg) => [
    `${PACKAGE_LABEL[pkg.tier]} — ${formatCurrency(pkg.price)}`,
    ...pkg.deliverables.map((d) => `  • ${d}`),
    ``,
  ])
}

export function buildProposalText(
  projectName: string,
  riskBuffer: number,
  result: PriceResult,
  packages: PackageQuote[],
): string {
  return [
    `Cotización — ${projectName}`,
    ``,
    `Precio sugerido: ${formatCurrency(result.suggestedPrice)}`,
    `Rango: ${formatCurrency(result.minPrice)} — ${formatCurrency(result.maxPrice)}`,
    ``,
    `Opciones:`,
    ``,
    ...packageLines(packages),
    `Desglose:`,
    ...buildBreakdown(result).map((line) => `  • ${line.label}: ${line.amount}`),
    ``,
    `Horas totales: ${formatHours(result.totalHours)} (incluye +${riskBuffer}% buffer)`,
    `Multiplicador de valor: ×${result.valueMultiplier}`,
    ``,
    `Generado con ValuePricer · FeeCraft`,
  ].join('\n')
}
