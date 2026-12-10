import type { CurrencyCode } from '../currency/currencies'
import type { TaxConfig } from '../pricing/taxes'

export interface TaxPreset {
  id: string
  label: string
  vatLabel: string
  withholdingLabel: string
  vatRate: number
  withholdingRate: number
  currency: CurrencyCode
}

/**
 * Valores de referencia para empezar; cada freelancer debe confirmarlos
 * según su régimen. Todos son editables en la UI.
 */
export const TAX_PRESETS: TaxPreset[] = [
  { id: 'PE', label: 'Perú', vatLabel: 'IGV', withholdingLabel: 'Retención 4ta categoría', vatRate: 18, withholdingRate: 8, currency: 'PEN' },
  { id: 'MX', label: 'México', vatLabel: 'IVA', withholdingLabel: 'Retención ISR', vatRate: 16, withholdingRate: 10, currency: 'MXN' },
  { id: 'CO', label: 'Colombia', vatLabel: 'IVA', withholdingLabel: 'Retención en la fuente', vatRate: 19, withholdingRate: 11, currency: 'COP' },
  { id: 'AR', label: 'Argentina', vatLabel: 'IVA', withholdingLabel: 'Retención', vatRate: 21, withholdingRate: 0, currency: 'ARS' },
  { id: 'CL', label: 'Chile', vatLabel: 'IVA', withholdingLabel: 'Retención boleta de honorarios', vatRate: 0, withholdingRate: 15.25, currency: 'CLP' },
  { id: 'ES', label: 'España', vatLabel: 'IVA', withholdingLabel: 'Retención IRPF', vatRate: 21, withholdingRate: 15, currency: 'EUR' },
  { id: 'OTHER', label: 'Otro', vatLabel: 'IVA', withholdingLabel: 'Retención', vatRate: 0, withholdingRate: 0, currency: 'USD' },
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
