import type { PackageConfig, TaxConfig, ValueLevers } from '../pricing'
import type { ExchangeRate } from '../currency/money'
import type { PppConfig } from '../ppp/priceLevels'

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
  /**
   * Valor anual estimado para el cliente, en la moneda de la cotización.
   * null = no se usa precio por valor.
   */
  clientValue: number | null
  /** % del valor para el cliente que se cobra. */
  valueShare: number
  /** Básico, Recomendado y Premium, en ese orden. */
  packages: PackageConfig[]
  /** Moneda de la cotización y tipo de cambio congelado al elegirla. */
  exchangeRate: ExchangeRate
  tax: TaxConfig
  /** Ajuste por país del cliente (PPP). */
  ppp: PppConfig
}
