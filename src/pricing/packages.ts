import {
  DEFAULT_PACKAGE_MULTIPLIERS,
  PACKAGE_MULTIPLIER_MAX,
  PACKAGE_MULTIPLIER_MIN,
} from './constants'
import type { PackageConfig, PackageQuote, PackageTier } from './types'

/** Lleva un multiplicador a [0.25, 5]; si no es un número usa el del nivel. */
export function normalizePackageMultiplier(tier: PackageTier, multiplier: number): number {
  if (!Number.isFinite(multiplier)) return DEFAULT_PACKAGE_MULTIPLIERS[tier]
  return Math.min(PACKAGE_MULTIPLIER_MAX, Math.max(PACKAGE_MULTIPLIER_MIN, multiplier))
}

/**
 * Precio de cada paquete = precio sugerido × multiplicador del paquete.
 * Marca los que quedan por debajo del piso de rentabilidad.
 */
export function computePackages(
  suggestedPrice: number,
  profitabilityFloor: number,
  configs: readonly PackageConfig[],
): PackageQuote[] {
  return configs.map((config) => {
    const multiplier = normalizePackageMultiplier(config.tier, config.multiplier)
    const price = Math.round(suggestedPrice * multiplier)
    return {
      tier: config.tier,
      multiplier,
      deliverables: config.deliverables.map((d) => d.trim()).filter(Boolean),
      price,
      belowFloor: price < profitabilityFloor,
    }
  })
}
