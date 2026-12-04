import type { PackageConfig, ValueLevers } from '../pricing'

export type {
  LeverKey,
  LeverLevel,
  PackageConfig,
  PackageQuote,
  PackageTier,
  PriceFactor,
  PriceResult,
  PriceWarning,
  ValueLevers,
} from '../pricing'

export interface ProjectType {
  id: string
  name: string
  description: string
  baseHourlyRate: number
}

export interface CalculatorState {
  projectType: ProjectType | null
  estimatedHours: number
  riskBuffer: number
  valueLevers: ValueLevers
  /** Valor anual estimado para el cliente (USD). null = no se usa precio por valor. */
  clientValue: number | null
  /** % del valor para el cliente que se cobra. */
  valueShare: number
  /** Básico, Recomendado y Premium, en ese orden. */
  packages: PackageConfig[]
}
