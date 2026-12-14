import { z } from 'zod'
import { BASE_CURRENCY, CURRENCIES, currencyCodeSchema, type CurrencyCode } from './currencies'

/**
 * Tipo de cambio congelado en una cotización: 1 USD = `rate` unidades de
 * `currency`. `date` es la fecha del dato del proveedor (YYYY-MM-DD).
 */
export const exchangeRateSchema = z.object({
  currency: currencyCodeSchema,
  rate: z.number().positive().finite(),
  date: z.string(),
})
export type ExchangeRate = z.infer<typeof exchangeRateSchema>

export const BASE_EXCHANGE_RATE: ExchangeRate = { currency: BASE_CURRENCY, rate: 1, date: '' }

/** Formatea y convierte montos calculados en USD a la moneda de la cotización. */
export interface Money {
  currency: CurrencyCode
  rate: number
  date: string
  /** USD → moneda local, redondeado a unidades. */
  toLocal: (usd: number) => number
  /** Moneda local → USD (sin redondear). */
  toBase: (local: number) => number
  /** Formatea un monto en USD, convertido a la moneda local. */
  format: (usd: number) => string
  /** Igual que format, con "+" delante de los positivos. */
  formatSigned: (usd: number) => string
  /** Formatea un monto que ya está en moneda local. */
  formatLocal: (local: number) => string
  /** Tarifa por hora: "$35/h", "S/ 121/h". */
  formatRate: (usdPerHour: number) => string
}

const formatters = new Map<CurrencyCode, Intl.NumberFormat>()

function formatterFor(currency: CurrencyCode): Intl.NumberFormat {
  let formatter = formatters.get(currency)
  if (!formatter) {
    formatter = new Intl.NumberFormat(CURRENCIES[currency].locale, {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
      minimumFractionDigits: 0,
    })
    formatters.set(currency, formatter)
  }
  return formatter
}

export function formatMoney(amount: number, currency: CurrencyCode): string {
  // Evita "-$0" cuando el redondeo deja un cero negativo.
  return formatterFor(currency).format(Object.is(amount, -0) ? 0 : amount)
}

export function createMoney({ currency, rate, date }: ExchangeRate): Money {
  const toLocal = (usd: number) => Math.round(usd * rate)
  const formatLocal = (local: number) => formatMoney(local, currency)
  return {
    currency,
    rate,
    date,
    toLocal,
    toBase: (local) => local / rate,
    formatLocal,
    format: (usd) => formatLocal(toLocal(usd)),
    formatSigned: (usd) => {
      const local = toLocal(usd)
      return `${local > 0 ? '+' : ''}${formatLocal(local)}`
    },
    formatRate: (usdPerHour) => `${formatLocal(toLocal(usdPerHour))}/h`,
  }
}

export const USD_MONEY = createMoney(BASE_EXCHANGE_RATE)
