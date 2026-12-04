import {
  LEVER_MAX,
  LEVER_MIN,
  LEVER_WEIGHTS,
  MULTIPLIER_MAX,
  MULTIPLIER_MIN,
  NEGOTIATION_RANGE,
} from './constants'
import { pricingInputSchema } from './schema'
import type { PriceResult, PricingInput, ValueLevers } from './types'

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const round2 = (value: number) => Math.round(value * 100) / 100

/** Score ponderado de las palancas, entre 1 y 5. */
export function computeWeightedScore(levers: ValueLevers): number {
  return (
    levers.businessImpact * LEVER_WEIGHTS.businessImpact +
    levers.strategicValue * LEVER_WEIGHTS.strategicValue +
    levers.urgency * LEVER_WEIGHTS.urgency +
    levers.exclusivity * LEVER_WEIGHTS.exclusivity
  )
}

/** Mapea el score (1–5) linealmente a [×0.8, ×3.0], redondeado a 2 decimales. */
export function computeValueMultiplier(levers: ValueLevers): number {
  const progress = (computeWeightedScore(levers) - LEVER_MIN) / (LEVER_MAX - LEVER_MIN)
  const multiplier = MULTIPLIER_MIN + progress * (MULTIPLIER_MAX - MULTIPLIER_MIN)
  return clamp(round2(multiplier), MULTIPLIER_MIN, MULTIPLIER_MAX)
}

export function computeTotalHours(estimatedHours: number, riskBuffer: number): number {
  return estimatedHours * (1 + riskBuffer / 100)
}

export function computeNegotiationRange(suggestedPrice: number) {
  return {
    minPrice: Math.round(suggestedPrice * (1 - NEGOTIATION_RANGE)),
    maxPrice: Math.round(suggestedPrice * (1 + NEGOTIATION_RANGE)),
  }
}

/**
 * Calcula el precio. Devuelve null si la entrada no es válida
 * (0 horas, negativos, NaN, palancas fuera de 1–5, buffer fuera de 0–50%).
 */
export function calculatePrice(input: unknown): PriceResult | null {
  const parsed = pricingInputSchema.safeParse(input)
  if (!parsed.success) return null
  return computePrice(parsed.data)
}

function computePrice({ baseHourlyRate, estimatedHours, riskBuffer, valueLevers }: PricingInput): PriceResult {
  const totalHours = computeTotalHours(estimatedHours, riskBuffer)
  const basePrice = Math.round(totalHours * baseHourlyRate)
  const valueMultiplier = computeValueMultiplier(valueLevers)
  const suggestedPrice = Math.round(basePrice * valueMultiplier)

  return {
    totalHours,
    baseHourlyRate,
    basePrice,
    valueMultiplier,
    valueAdjustment: suggestedPrice - basePrice,
    suggestedPrice,
    ...computeNegotiationRange(suggestedPrice),
  }
}
