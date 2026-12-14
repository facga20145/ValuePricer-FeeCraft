import { z } from 'zod'
import {
  LEVER_LEVELS,
  PACKAGE_DELIVERABLE_MAX_LENGTH,
  PACKAGE_MAX_DELIVERABLES,
  PACKAGE_MULTIPLIER_MAX,
  PACKAGE_MULTIPLIER_MIN,
  PACKAGE_TIERS,
  RISK_BUFFER_MAX,
  RISK_BUFFER_MIN,
  VALUE_SHARE_DEFAULT,
  VALUE_SHARE_MAX,
  VALUE_SHARE_MIN,
} from './constants'

export const leverLevelSchema = z.literal(LEVER_LEVELS)

export const valueLeversSchema = z.object({
  businessImpact: leverLevelSchema,
  urgency: leverLevelSchema,
  exclusivity: leverLevelSchema,
  strategicValue: leverLevelSchema,
})

/** Valor anual estimado para el cliente. null u omitido = no se usa precio por valor. */
export const clientValueSchema = z.number().nonnegative().finite().nullable()

export const valueShareSchema = z.number().min(VALUE_SHARE_MIN).max(VALUE_SHARE_MAX)

/** Nivel de precios de un país respecto de EE. UU. (PPP / tipo de cambio). */
export const priceLevelSchema = z.number().positive().finite()

export const packageTierSchema = z.enum(PACKAGE_TIERS)

export const packageConfigSchema = z.object({
  tier: packageTierSchema,
  multiplier: z.number().min(PACKAGE_MULTIPLIER_MIN).max(PACKAGE_MULTIPLIER_MAX),
  deliverables: z.array(z.string().max(PACKAGE_DELIVERABLE_MAX_LENGTH)).max(PACKAGE_MAX_DELIVERABLES),
})

/** Exactamente un paquete por nivel, en orden: básico, recomendado, premium. */
export const packageConfigsSchema = z
  .array(packageConfigSchema)
  .length(PACKAGE_TIERS.length)
  .refine((list) => list.every((p, i) => p.tier === PACKAGE_TIERS[i]), {
    message: 'Los paquetes deben ser basic, recommended y premium, en ese orden',
  })

export const pricingInputSchema = z.object({
  baseHourlyRate: z.number().positive().finite(),
  estimatedHours: z.number().positive().finite(),
  riskBuffer: z.number().min(RISK_BUFFER_MIN).max(RISK_BUFFER_MAX),
  valueLevers: valueLeversSchema,
  clientValue: clientValueSchema.optional(),
  valueShare: valueShareSchema.default(VALUE_SHARE_DEFAULT),
  /** Nivel de precios del país del cliente (EE. UU. = 1). Omitido = sin ajuste. */
  priceLevel: priceLevelSchema.optional(),
})
