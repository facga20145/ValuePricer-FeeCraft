import type { RatesSnapshot } from './rates'

/**
 * Último recurso si no hay red ni caché. Valores de referencia del
 * 09/12/2026 (Frankfurter para EUR/MXN, ExchangeRate-API para el resto).
 * La UI muestra la fecha para que se note que no es un valor actual.
 */
export const FALLBACK_RATES: RatesSnapshot = {
  rates: {
    EUR: 0.91912,
    MXN: 19.796,
    PEN: 3.465758,
    COP: 3497.854643,
    ARS: 1624.4364,
    CLP: 1027.859951,
  },
  date: '2026-12-09',
  fetchedAt: 0,
  sources: ['valores incluidos en la app'],
}
