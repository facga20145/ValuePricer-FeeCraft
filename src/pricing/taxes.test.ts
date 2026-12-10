import { describe, expect, it } from 'vitest'
import { computeTaxes, taxConfigSchema } from './taxes'

describe('computeTaxes', () => {
  it('Perú por defecto: IGV 18% y retención 8%', () => {
    expect(computeTaxes(10000, { vatRate: 18, withholdingRate: 8 })).toEqual({
      subtotal: 10000,
      vat: 1800,
      totalForClient: 11800,
      withholding: 800,
      clientPays: 11000,
      freelancerNet: 9200,
    })
  })

  it('sin impuestos el total y el neto son el subtotal', () => {
    expect(computeTaxes(3007, { vatRate: 0, withholdingRate: 0 })).toMatchObject({
      totalForClient: 3007,
      clientPays: 3007,
      freelancerNet: 3007,
    })
  })

  it('solo retención (boleta de honorarios en Chile)', () => {
    expect(computeTaxes(1000000, { vatRate: 0, withholdingRate: 15.25 })).toMatchObject({
      vat: 0,
      withholding: 152500,
      freelancerNet: 847500,
    })
  })

  it('redondea a unidades y las líneas siempre suman', () => {
    for (const subtotal of [1, 7, 333, 3007, 10421, 999999]) {
      for (const [vatRate, withholdingRate] of [[18, 8], [16, 10], [19, 11], [21, 15], [12.5, 3.33]]) {
        const t = computeTaxes(subtotal, { vatRate, withholdingRate })
        expect(Number.isInteger(t.vat) && Number.isInteger(t.withholding)).toBe(true)
        expect(t.totalForClient).toBe(t.subtotal + t.vat)
        expect(t.clientPays).toBe(t.totalForClient - t.withholding)
        expect(t.freelancerNet).toBe(t.subtotal - t.withholding)
      }
    }
  })
})

describe('taxConfigSchema', () => {
  it('rechaza porcentajes negativos o mayores a 50', () => {
    const base = { enabled: true, country: 'PE', vatRate: 18, withholdingRate: 8 }
    expect(taxConfigSchema.safeParse(base).success).toBe(true)
    expect(taxConfigSchema.safeParse({ ...base, vatRate: -1 }).success).toBe(false)
    expect(taxConfigSchema.safeParse({ ...base, withholdingRate: 51 }).success).toBe(false)
  })
})
