import {
  LEVER_MAX,
  LEVER_MIN,
  LEVER_WEIGHTS,
  MULTIPLIER_MAX,
  MULTIPLIER_MIN,
  NEGOTIATION_RANGE,
  PPP_EXPONENT,
  PPP_FACTOR_MAX,
  PPP_FACTOR_MIN,
  VALUE_BLEND_STRATEGY,
  VALUE_BLEND_WEIGHT,
  type ValueBlendStrategy,
} from './constants'
import { pricingInputSchema } from './schema'
import type {
  LeverKey,
  ParsedPricingInput,
  PriceFactor,
  PriceResult,
  PriceWarning,
  PricingMethod,
  ValueLevers,
} from './types'

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const round2 = (value: number) => Math.round(value * 100) / 100

/** Cuánto sube el multiplicador por cada punto de score. */
const MULTIPLIER_SLOPE = (MULTIPLIER_MAX - MULTIPLIER_MIN) / (LEVER_MAX - LEVER_MIN)
/** Score con el que el multiplicador vale exactamente ×1.0 (≈1.36). */
const NEUTRAL_SCORE = LEVER_MIN + (1 - MULTIPLIER_MIN) / MULTIPLIER_SLOPE

const LEVER_KEYS = Object.keys(LEVER_WEIGHTS) as LeverKey[]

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

/**
 * Aporte de cada palanca al multiplicador, como fracción del coste base.
 * Como el multiplicador es lineal en el score, se descompone exactamente:
 * Σ aportes = multiplicador − 1. Una palanca en 1 resta; en 2 o más suma.
 */
export function computeLeverContributions(levers: ValueLevers): Record<LeverKey, number> {
  return Object.fromEntries(
    LEVER_KEYS.map((key) => [key, LEVER_WEIGHTS[key] * (levers[key] - NEUTRAL_SCORE) * MULTIPLIER_SLOPE]),
  ) as Record<LeverKey, number>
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
 * Factor por país del cliente, suavizado y acotado:
 * clamp(nivel ^ 0.5, ×0.6, ×1.4), redondeado a 2 decimales.
 * Ej.: Perú (0.515) → ×0.72; Suiza (1.12) → ×1.06; India (0.23) → ×0.6.
 */
export function computePppFactor(priceLevel: number | null | undefined): number {
  if (priceLevel == null || !(priceLevel > 0)) return 1
  return clamp(round2(priceLevel ** PPP_EXPONENT), PPP_FACTOR_MIN, PPP_FACTOR_MAX)
}

/** Precio por valor: un % del valor anual que el proyecto genera para el cliente. */
export function computeValuePrice(clientValue: number | null | undefined, valueShare: number): number | null {
  if (clientValue == null || clientValue <= 0) return null
  return Math.round((clientValue * valueShare) / 100)
}

/** Combina el precio por esfuerzo con el precio por valor según la estrategia. */
export function blendPrices(
  effortPrice: number,
  valuePrice: number | null,
  strategy: ValueBlendStrategy = VALUE_BLEND_STRATEGY,
): { price: number; method: PricingMethod } {
  if (valuePrice === null) return { price: effortPrice, method: 'effort' }
  if (strategy === 'weighted') {
    return {
      price: Math.round(valuePrice * VALUE_BLEND_WEIGHT + effortPrice * (1 - VALUE_BLEND_WEIGHT)),
      method: 'blended',
    }
  }
  return valuePrice > effortPrice ? { price: valuePrice, method: 'value' } : { price: effortPrice, method: 'effort' }
}

export interface CalculateOptions {
  strategy?: ValueBlendStrategy
}

/**
 * Calcula el precio. Devuelve null si la entrada no es válida
 * (0 horas, negativos, NaN, palancas fuera de 1–5, buffer fuera de 0–50%).
 */
export function calculatePrice(input: unknown, options: CalculateOptions = {}): PriceResult | null {
  const parsed = pricingInputSchema.safeParse(input)
  if (!parsed.success) return null
  return computePrice(parsed.data, options.strategy)
}

function computePrice(input: ParsedPricingInput, strategy?: ValueBlendStrategy): PriceResult {
  const { baseHourlyRate, estimatedHours, riskBuffer, valueLevers, clientValue, valueShare, priceLevel } = input

  const totalHours = computeTotalHours(estimatedHours, riskBuffer)
  const basePrice = Math.round(totalHours * baseHourlyRate)
  const valueMultiplier = computeValueMultiplier(valueLevers)
  const leveredPrice = Math.round(basePrice * valueMultiplier)
  // El ajuste por país solo toca el precio por esfuerzo: el precio por valor
  // ya está en la economía del cliente y el piso son tus costos.
  const locationFactor = computePppFactor(priceLevel)
  const effortPrice = Math.round(leveredPrice * locationFactor)

  const valuePrice = computeValuePrice(clientValue, valueShare)
  const { price: suggestedPrice, method: pricingMethod } = blendPrices(effortPrice, valuePrice, strategy)
  const { minPrice, maxPrice } = computeNegotiationRange(suggestedPrice)

  const profitabilityFloor = basePrice

  return {
    totalHours,
    baseHourlyRate,
    basePrice,
    valueMultiplier,
    valueAdjustment: leveredPrice - basePrice,
    locationFactor,
    locationAdjustment: effortPrice - leveredPrice,
    effortPrice,
    valuePrice,
    pricingMethod,
    suggestedPrice,
    minPrice,
    maxPrice,
    profitabilityFloor,
    factors: buildFactors(input, basePrice, leveredPrice, effortPrice, suggestedPrice),
    warnings: buildWarnings(profitabilityFloor, suggestedPrice, minPrice),
  }
}

function buildFactors(
  { baseHourlyRate, estimatedHours, riskBuffer, valueLevers, clientValue, valueShare, priceLevel }: ParsedPricingInput,
  basePrice: number,
  leveredPrice: number,
  effortPrice: number,
  suggestedPrice: number,
): PriceFactor[] {
  const factors: PriceFactor[] = []

  if (riskBuffer > 0) {
    factors.push({
      kind: 'riskBuffer',
      bufferPercent: riskBuffer,
      percent: riskBuffer,
      amount: basePrice - Math.round(estimatedHours * baseHourlyRate),
    })
  }

  const contributions = computeLeverContributions(valueLevers)
  const leverFactors = LEVER_KEYS.map((lever) => ({
    kind: 'lever' as const,
    lever,
    level: valueLevers[lever],
    percent: contributions[lever] * 100,
    amount: Math.round(contributions[lever] * basePrice),
  }))
  // Los montos redondeados deben sumar exactamente el ajuste del multiplicador
  // (que además usa el multiplicador redondeado a 2 decimales): la diferencia
  // de redondeo se asigna a la palanca de mayor peso en el resultado.
  const residual = leveredPrice - basePrice - leverFactors.reduce((sum, f) => sum + f.amount, 0)
  if (residual !== 0) {
    const largest = leverFactors.reduce((a, b) => (Math.abs(b.amount) > Math.abs(a.amount) ? b : a))
    largest.amount += residual
  }
  factors.push(...leverFactors)

  if (priceLevel != null && effortPrice !== leveredPrice) {
    const factor = computePppFactor(priceLevel)
    factors.push({
      kind: 'location',
      priceLevel,
      factor,
      percent: (factor - 1) * 100,
      amount: effortPrice - leveredPrice,
    })
  }

  if (suggestedPrice !== effortPrice && clientValue) {
    const amount = suggestedPrice - effortPrice
    factors.push({
      kind: 'valuePricing',
      clientValue,
      valueShare,
      percent: (amount / effortPrice) * 100,
      amount,
    })
  }

  return factors
}

function buildWarnings(floor: number, price: number, minPrice: number): PriceWarning[] {
  if (price < floor) return [{ kind: 'priceBelowFloor', floor, price }]
  if (minPrice < floor) return [{ kind: 'rangeBelowFloor', floor, minPrice }]
  return []
}
