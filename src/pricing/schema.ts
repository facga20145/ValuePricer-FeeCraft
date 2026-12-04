import { z } from 'zod'
import {
  LEVER_LEVELS,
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

export const pricingInputSchema = z.object({
  baseHourlyRate: z.number().positive().finite(),
  estimatedHours: z.number().positive().finite(),
  riskBuffer: z.number().min(RISK_BUFFER_MIN).max(RISK_BUFFER_MAX),
  valueLevers: valueLeversSchema,
  clientValue: clientValueSchema.optional(),
  valueShare: valueShareSchema.default(VALUE_SHARE_DEFAULT),
})
