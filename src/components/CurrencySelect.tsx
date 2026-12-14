import { useId } from 'react'
import { BASE_CURRENCY, CURRENCY_CODES, type CurrencyCode } from '../currency/currencies'
import type { LoadedRates } from '../currency/rates'
import { formatRateDate } from '../utils/quote'
import { useI18n } from '../i18n'

interface Props {
  value: CurrencyCode
  rates: LoadedRates | null
  onChange: (currency: CurrencyCode) => void
}

function currencyName(code: CurrencyCode, locale: string): string {
  try {
    return new Intl.DisplayNames([locale], { type: 'currency' }).of(code) ?? code
  } catch {
    return code
  }
}

export function CurrencySelect({ value, rates, onChange }: Props) {
  const { t } = useI18n()
  const id = useId()
  const available = (code: CurrencyCode) => code === BASE_CURRENCY || rates?.snapshot.rates[code] !== undefined
  const warning =
    rates && rates.status !== 'fresh' ? t.currency.offline(formatRateDate(rates.snapshot.date, t)) : null

  return (
    <div className="flex items-center gap-2">
      {warning && (
        <span className="hidden md:inline text-[10px] text-amber-400" role="status">{warning}</span>
      )}
      <label htmlFor={id} className="sr-only">{t.currency.label}</label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as CurrencyCode)}
        title={warning ?? currencyName(value, t.locale)}
        className="h-8 rounded-lg px-2 text-xs text-[#ddd] outline-none focus:border-white/30"
        style={{ background: '#141414', border: '1px solid rgba(255,255,255,0.15)' }}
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
