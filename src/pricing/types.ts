import type { z } from 'zod'
import type { leverLevelSchema, pricingInputSchema, valueLeversSchema } from './schema'

export type LeverLevel = z.infer<typeof leverLevelSchema>
export type ValueLevers = z.infer<typeof valueLeversSchema>
export type PricingInput = z.infer<typeof pricingInputSchema>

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
  suggestedPrice: number
  minPrice: number
  maxPrice: number
}
