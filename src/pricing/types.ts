import type { z } from 'zod'
import type {
  leverLevelSchema,
  packageConfigSchema,
  packageTierSchema,
  pricingInputSchema,
  valueLeversSchema,
} from './schema'

export type PackageTier = z.infer<typeof packageTierSchema>
export type PackageConfig = z.infer<typeof packageConfigSchema>

/** Un paquete con su precio ya calculado. */
export interface PackageQuote extends PackageConfig {
  price: number
  /** El precio del paquete no cubre el piso de rentabilidad. */
  belowFloor: boolean
}

export type LeverLevel = z.infer<typeof leverLevelSchema>
export type ValueLevers = z.infer<typeof valueLeversSchema>
export type LeverKey = keyof ValueLevers
/** Entrada del motor (valueShare y clientValue son opcionales). */
export type PricingInput = z.input<typeof pricingInputSchema>
/** Entrada ya validada, con valores por defecto aplicados. */
export type ParsedPricingInput = z.output<typeof pricingInputSchema>

/** Qué precio se terminó usando como precio sugerido. */
export type PricingMethod = 'effort' | 'value' | 'blended'

/**
 * Un factor que movió el precio. `amount` está en dinero y `percent` en
 * puntos porcentuales sobre la referencia de cada factor:
 * - riskBuffer: sobre el coste de las horas sin buffer.
 * - lever: sobre el coste base (horas con buffer × tarifa).
 * - location: sobre el precio con multiplicador (antes del ajuste por país).
 * - valuePricing: sobre el precio por esfuerzo.
 */
export type PriceFactor =
  | { kind: 'riskBuffer'; bufferPercent: number; percent: number; amount: number }
  | { kind: 'lever'; lever: LeverKey; level: LeverLevel; percent: number; amount: number }
  | { kind: 'location'; priceLevel: number; factor: number; percent: number; amount: number }
  | { kind: 'valuePricing'; clientValue: number; valueShare: number; percent: number; amount: number }

export type PriceWarning =
  /** El precio sugerido no cubre las horas × tarifa × (1 + buffer). */
  | { kind: 'priceBelowFloor'; floor: number; price: number }
  /** Negociar hasta el extremo bajo del rango deja de cubrir el piso. */
  | { kind: 'rangeBelowFloor'; floor: number; minPrice: number }

/** Resultado numérico del motor. Sin textos: el formateo es tarea de la UI. */
export interface PriceResult {
  /** Horas estimadas × (1 + buffer). */
  totalHours: number
  baseHourlyRate: number
  /** Coste por tiempo: totalHours × tarifa, redondeado. */
  basePrice: number
  valueMultiplier: number
  /** Cuánto suma (o resta) el multiplicador sobre basePrice. */
  valueAdjustment: number
  /** Factor por país del cliente (1 si no se ajusta). */
  locationFactor: number
  /** Cuánto suma (o resta) el ajuste por país sobre basePrice × multiplicador. */
  locationAdjustment: number
  /** Precio por esfuerzo: basePrice × multiplicador × factor por país. */
  effortPrice: number
  /** Precio por valor: % del valor para el cliente. null si no se indicó valor. */
  valuePrice: number | null
  pricingMethod: PricingMethod
  suggestedPrice: number
  minPrice: number
  maxPrice: number
  /** Mínimo para no perder dinero: horas × tarifa × (1 + buffer). */
  profitabilityFloor: number
  /** Factores que movieron el precio, en orden de aplicación. */
  factors: PriceFactor[]
  warnings: PriceWarning[]
}
