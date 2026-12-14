import { useId } from 'react'
import { computePppFactor } from '../pricing'
import { countryName, countryOptions } from '../ppp/countries'
import type { PppConfig, PriceLevelStatus, PriceLevelTable } from '../ppp/priceLevels'
import { useI18n } from '../i18n'

interface Props {
  ppp: PppConfig
  /** Tabla incluida en la app: da la lista de países. null mientras carga. */
  table: PriceLevelTable | null
  status: PriceLevelStatus | 'loading' | null
  onToggle: (enabled: boolean) => void
  onCountryChange: (country: string) => void
}

export function PppSection({ ppp, table, status, onToggle, onCountryChange }: Props) {
  const { t } = useI18n()
  const toggleId = useId()
  const countryId = useId()
  const factor = computePppFactor(ppp.priceLevel)
  const percent = Math.round((factor - 1) * 100)
  const options = table ? countryOptions(Object.keys(table.levels), t.locale) : null

  return (
    <div className="mt-8 pt-6" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
      <div className="flex justify-between items-center gap-3 mb-2">
        <span className="text-sm font-semibold text-[#ddd] tracking-tight">{t.ppp.title}</span>
        <label htmlFor={toggleId} className="flex items-center gap-2 text-xs text-[#bbb] cursor-pointer">
          <input
            id={toggleId}
            type="checkbox"
            role="switch"
            checked={ppp.enabled}
            aria-describedby={`${toggleId}-desc`}
            onChange={(e) => onToggle(e.target.checked)}
            className="accent-white"
          />
          {t.ppp.toggle}
        </label>
      </div>
      <p id={`${toggleId}-desc`} className="text-xs text-[#999] mb-3 font-light">{t.ppp.description}</p>

      {ppp.enabled && (
        <>
          <label htmlFor={countryId} className="sr-only">{t.ppp.title}</label>
          <select
            id={countryId}
            value={ppp.country}
            onChange={(e) => onCountryChange(e.target.value)}
            disabled={!options}
            aria-describedby={`${countryId}-level`}
            className="w-full h-11 rounded-lg px-3 text-sm text-white outline-none focus:border-white/30 disabled:opacity-50"
            style={{ background: '#1a1a1a', border: '1px solid rgba(255,255,255,0.08)' }}
          >
            {options ? (
              <>
                <optgroup label={t.ppp.featured}>
                  {options.featured.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
                </optgroup>
                <optgroup label={t.ppp.all}>
                  {options.rest.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
                </optgroup>
              </>
            ) : (
              <option value={ppp.country}>{countryName(ppp.country, t.locale)}</option>
            )}
          </select>

          <div id={`${countryId}-level`} className="flex justify-between items-baseline mt-3 text-xs" aria-live="polite">
            <span className="text-[#999] font-light">
              {t.ppp.level(Math.round(ppp.priceLevel * 100), ppp.year)}
              {status === 'loading' && t.ppp.loading}
              {(status === 'stale' || status === 'fallback') && t.ppp.offline}
            </span>
            <span className="text-white font-semibold tabular-nums shrink-0 ml-3">
              ×{factor}{percent !== 0 && <span className="text-[#999] font-normal"> ({percent > 0 ? '+' : ''}{percent}%)</span>}
            </span>
          </div>
          <p className="text-[11px] text-[#999] mt-2 font-light leading-relaxed">{t.ppp.formula}</p>
        </>
      )}
    </div>
  )
}
