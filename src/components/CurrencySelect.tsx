import { useId } from 'react'
import { BASE_CURRENCY, CURRENCIES, CURRENCY_CODES, type CurrencyCode } from '../currency/currencies'
import type { LoadedRates } from '../currency/rates'
import { formatRateDate } from '../utils/quote'

interface Props {
  value: CurrencyCode
  rates: LoadedRates | null
  onChange: (currency: CurrencyCode) => void
}

export function CurrencySelect({ value, rates, onChange }: Props) {
  const id = useId()
  const available = (code: CurrencyCode) => code === BASE_CURRENCY || rates?.snapshot.rates[code] !== undefined
  const warning =
    rates && rates.status !== 'fresh'
      ? `Sin conexión: tipo de cambio del ${formatRateDate(rates.snapshot.date)}`
      : null

  return (
    <div className="flex items-center gap-2">
      {warning && (
        <span className="hidden md:inline text-[10px] text-amber-400/80" role="status">{warning}</span>
      )}
      <label htmlFor={id} className="sr-only">Moneda de la cotización</label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as CurrencyCode)}
        title={warning ?? CURRENCIES[value].name}
        className="h-8 rounded-lg px-2 text-xs text-[#ccc] outline-none focus:border-white/30"
        style={{ background: '#141414', border: '1px solid rgba(255,255,255,0.1)' }}
      >
        {CURRENCY_CODES.map((code) => (
          <option key={code} value={code} disabled={!available(code)}>
            {code}{!available(code) && rates === null ? ' …' : ''}
          </option>
        ))}
      </select>
    </div>
  )
}
