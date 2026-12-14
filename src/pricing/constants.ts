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

/**
 * Precio por valor: % del valor anual estimado para el cliente que se cobra.
 * El rango recomendado es 10–20% (el cliente recupera la inversión 5–10 veces).
 */
export const VALUE_SHARE_DEFAULT = 15
export const VALUE_SHARE_RECOMMENDED_MIN = 10
export const VALUE_SHARE_RECOMMENDED_MAX = 20
export const VALUE_SHARE_MIN = 5
export const VALUE_SHARE_MAX = 30

/**
 * Cómo se combinan el precio por esfuerzo y el precio por valor.
 * - 'max': se cobra el mayor de los dos (recomendado).
 * - 'weighted': promedio ponderado con VALUE_BLEND_WEIGHT para el precio por valor.
 */
/** Paquetes que se ofrecen a partir del precio sugerido. */
export const PACKAGE_TIERS = ['basic', 'recommended', 'premium'] as const
export const DEFAULT_PACKAGE_MULTIPLIERS = { basic: 0.75, recommended: 1.0, premium: 1.5 } as const
export const PACKAGE_MULTIPLIER_MIN = 0.25
export const PACKAGE_MULTIPLIER_MAX = 5
export const PACKAGE_MAX_DELIVERABLES = 20
export const PACKAGE_DELIVERABLE_MAX_LENGTH = 200

export type ValueBlendStrategy = 'max' | 'weighted'
export const VALUE_BLEND_STRATEGY: ValueBlendStrategy = 'max'
export const VALUE_BLEND_WEIGHT = 0.5

/**
 * Ajuste por país del cliente (PPP). factor = clamp(nivel ^ EXPONENTE, MIN, MAX),
 * donde nivel = precios del país / precios de EE. UU. (EE. UU. = 1).
 * El exponente 0.5 recorre la mitad de la brecha en escala logarítmica.
 */
export const PPP_EXPONENT = 0.5
export const PPP_FACTOR_MIN = 0.6
export const PPP_FACTOR_MAX = 1.4
