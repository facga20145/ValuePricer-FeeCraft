import { z } from 'zod'

export const TAX_RATE_MAX = 50

export const taxConfigSchema = z.object({
  enabled: z.boolean(),
  /** Id del preset de país (ver data/taxPresets). */
  country: z.string(),
  /** IGV / IVA, en %. Se suma al subtotal. */
  vatRate: z.number().min(0).max(TAX_RATE_MAX),
  /** Retención, en %. La descuenta el cliente sobre el subtotal. */
  withholdingRate: z.number().min(0).max(TAX_RATE_MAX),
})
export type TaxConfig = z.infer<typeof taxConfigSchema>

export interface TaxBreakdown {
  subtotal: number
  vat: number
  /** Total del comprobante: subtotal + IGV/IVA. */
  totalForClient: number
  withholding: number
  /** Lo que el cliente transfiere: total − retención. */
  clientPays: number
  /** Lo que le queda al freelancer: subtotal − retención (el IGV/IVA se declara). */
  freelancerNet: number
}

/**
 * Impuestos sobre un subtotal ya expresado en la moneda de la cotización.
 * Cada monto se redondea a unidades y los totales se derivan de los montos
 * redondeados, así las líneas siempre suman.
 */
export function computeTaxes(subtotal: number, { vatRate, withholdingRate }: Pick<TaxConfig, 'vatRate' | 'withholdingRate'>): TaxBreakdown {
  const vat = Math.round((subtotal * vatRate) / 100)
  const withholding = Math.round((subtotal * withholdingRate) / 100)
  const totalForClient = subtotal + vat
  return {
    subtotal,
    vat,
    totalForClient,
    withholding,
    clientPays: totalForClient - withholding,
    freelancerNet: subtotal - withholding,
  }
}
