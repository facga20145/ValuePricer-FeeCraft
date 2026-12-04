/** Tarifa base por hora (USD) de cada tipo de proyecto. */
export const BASE_HOURLY_RATES = {
  landing: 35,
  ecommerce: 55,
  saas: 70,
  api: 65,
  consulting: 90,
  mobile: 75,
} as const

/** Pesos de cada palanca de valor en el score ponderado. Suman 1. */
export const LEVER_WEIGHTS = {
  businessImpact: 0.35,
  strategicValue: 0.3,
  urgency: 0.2,
  exclusivity: 0.15,
} as const

/** Niveles válidos de una palanca (slider de 1 a 5). */
export const LEVER_LEVELS = [1, 2, 3, 4, 5] as const
export const LEVER_MIN = 1
export const LEVER_MAX = 5

/** Límites del multiplicador de valor. Score 1 → ×0.8, score 5 → ×3.0. */
export const MULTIPLIER_MIN = 0.8
export const MULTIPLIER_MAX = 3.0

/** Buffer de riesgo permitido, en porcentaje. */
export const RISK_BUFFER_MIN = 0
export const RISK_BUFFER_MAX = 50

/** Opciones de buffer que ofrece la UI. */
export const RISK_BUFFER_OPTIONS = [0, 10, 20, 30, 50] as const
export const RECOMMENDED_RISK_BUFFER = 20

/** Horas estimadas permitidas por la UI. */
export const HOURS_MIN = 1
export const HOURS_MAX = 2000

/** Rango de negociación: ±15% sobre el precio sugerido. */
export const NEGOTIATION_RANGE = 0.15
