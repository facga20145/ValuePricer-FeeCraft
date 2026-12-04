import { z } from 'zod'
import { LEVER_LEVELS, RISK_BUFFER_MAX, RISK_BUFFER_MIN } from './constants'

export const leverLevelSchema = z.literal(LEVER_LEVELS)

export const valueLeversSchema = z.object({
  businessImpact: leverLevelSchema,
  urgency: leverLevelSchema,
  exclusivity: leverLevelSchema,
  strategicValue: leverLevelSchema,
})

export const pricingInputSchema = z.object({
  baseHourlyRate: z.number().positive().finite(),
  estimatedHours: z.number().positive().finite(),
  riskBuffer: z.number().min(RISK_BUFFER_MIN).max(RISK_BUFFER_MAX),
  valueLevers: valueLeversSchema,
})
