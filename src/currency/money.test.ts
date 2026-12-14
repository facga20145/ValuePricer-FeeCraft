import { describe, expect, it } from 'vitest'
import { createMoney, formatMoney, USD_MONEY } from './money'

/** Intl usa espacios no separables; los normalizamos para comparar. */
const plain = (s: string) => s.replace(new RegExp(`[${String.fromCharCode(0xa0, 0x202f)}]`, 'g'), ' ')

const pen = createMoney({ currency: 'PEN', rate: 3.465758, date: '2026-12-09' })

describe('formatMoney', () => {
  it.each([
    ['USD', '$1,234,567'],
    ['PEN', 'S/ 1,234,567'],
    ['EUR', '1.234.567 €'],
    ['MXN', '$1,234,567'],
    ['COP', '$ 1.234.567'],
    ['ARS', '$ 1.234.567'],
    ['CLP', '$1.234.567'],
  ] as const)('formatea %s con la convención local y sin decimales', (currency, expected) => {
    expect(plain(formatMoney(1234567, currency))).toBe(expected)
  })

  it('no muestra "-0"', () => {
    expect(formatMoney(-0, 'USD')).toBe('$0')
  })
})

describe('Money', () => {
  it('USD es la identidad: mantiene los textos de siempre', () => {
    expect(USD_MONEY.format(3007)).toBe('$3,007')
    expect(USD_MONEY.formatSigned(1327)).toBe('+$1,327')
    expect(USD_MONEY.formatSigned(-336)).toBe('-$336')
    expect(USD_MONEY.formatRate(35)).toBe('$35/h')
  })

  it('convierte USD a la moneda local redondeando a unidades', () => {
    expect(pen.toLocal(3007)).toBe(Math.round(3007 * 3.465758))
    expect(plain(pen.format(3007))).toBe('S/ 10,422')
    expect(plain(pen.formatRate(35))).toBe('S/ 121/h')
  })

  it('toBase deshace la conversión', () => {
    expect(pen.toBase(pen.toLocal(1000))).toBeCloseTo(1000, 0)
    expect(pen.toLocal(pen.toBase(50000))).toBe(50000)
  })

  it('formatSigned pone "+" solo si el monto convertido es positivo', () => {
    expect(plain(pen.formatSigned(100))).toBe('+S/ 347')
    expect(plain(pen.formatSigned(0.1))).toBe('S/ 0')
  })
})
