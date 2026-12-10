import { createContext, useContext } from 'react'
import { USD_MONEY, type Money } from './money'

export const MoneyContext = createContext<Money>(USD_MONEY)

/** Money de la cotización actual (moneda + tipo de cambio). */
export function useMoney(): Money {
  return useContext(MoneyContext)
}
