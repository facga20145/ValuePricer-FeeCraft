import { z } from 'zod'

export const CURRENCY_CODES = ['USD', 'PEN', 'EUR', 'MXN', 'COP', 'ARS', 'CLP'] as const
export type CurrencyCode = (typeof CURRENCY_CODES)[number]
export const currencyCodeSchema = z.enum(CURRENCY_CODES)

/** Las tarifas base y el motor de precios trabajan en esta moneda. */
export const BASE_CURRENCY: CurrencyCode = 'USD'

export interface CurrencyInfo {
  code: CurrencyCode
  name: string
  /** Locale usado por Intl.NumberFormat para esta moneda. */
  locale: string
}

export const CURRENCIES: Record<CurrencyCode, CurrencyInfo> = {
  USD: { code: 'USD', name: 'Dólar estadounidense', locale: 'en-US' },
  PEN: { code: 'PEN', name: 'Sol peruano', locale: 'es-PE' },
  EUR: { code: 'EUR', name: 'Euro', locale: 'es-ES' },
  MXN: { code: 'MXN', name: 'Peso mexicano', locale: 'es-MX' },
  COP: { code: 'COP', name: 'Peso colombiano', locale: 'es-CO' },
  ARS: { code: 'ARS', name: 'Peso argentino', locale: 'es-AR' },
  CLP: { code: 'CLP', name: 'Peso chileno', locale: 'es-CL' },
}
