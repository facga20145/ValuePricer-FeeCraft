import type { CurrencyCode } from '../currency/currencies'
import type { TaxConfig } from '../pricing/taxes'

export interface TaxPreset {
  /** Código ISO del país, u OTHER. Los nombres están en src/i18n. */
  id: string
  /** Sigla del impuesto al consumo (no se traduce). */
  vatLabel: string
  vatRate: number
  withholdingRate: number
  currency: CurrencyCode
}

/**
 * Valores de referencia para empezar; cada freelancer debe confirmarlos
 * según su régimen. Todos son editables en la UI.
 */
export const TAX_PRESETS: TaxPreset[] = [
  { id: 'PE', vatLabel: 'IGV', vatRate: 18, withholdingRate: 8, currency: 'PEN' },
  { id: 'MX', vatLabel: 'IVA', vatRate: 16, withholdingRate: 10, currency: 'MXN' },
  { id: 'CO', vatLabel: 'IVA', vatRate: 19, withholdingRate: 11, currency: 'COP' },
  { id: 'AR', vatLabel: 'IVA', vatRate: 21, withholdingRate: 0, currency: 'ARS' },
  { id: 'CL', vatLabel: 'IVA', vatRate: 0, withholdingRate: 15.25, currency: 'CLP' },
  { id: 'ES', vatLabel: 'IVA', vatRate: 21, withholdingRate: 15, currency: 'EUR' },
  { id: 'OTHER', vatLabel: 'IVA', vatRate: 0, withholdingRate: 0, currency: 'USD' },
]

export const DEFAULT_TAX_PRESET = TAX_PRESETS[0]

export function taxPreset(id: string): TaxPreset {
  return TAX_PRESETS.find((p) => p.id === id) ?? TAX_PRESETS[TAX_PRESETS.length - 1]
}

export const DEFAULT_TAX_CONFIG: TaxConfig = {
  enabled: false,
  country: DEFAULT_TAX_PRESET.id,
  vatRate: DEFAULT_TAX_PRESET.vatRate,
  withholdingRate: DEFAULT_TAX_PRESET.withholdingRate,
}
