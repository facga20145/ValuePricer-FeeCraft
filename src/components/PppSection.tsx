import { useId } from 'react'
import { computePppFactor } from '../pricing'
import { countryName, countryOptions } from '../ppp/countries'
import type { PppConfig, PriceLevelStatus, PriceLevelTable } from '../ppp/priceLevels'

interface Props {
  ppp: PppConfig
  /** Tabla incluida en la app: da la lista de países. null mientras carga. */
  table: PriceLevelTable | null
  status: PriceLevelStatus | 'loading' | null
  onToggle: (enabled: boolean) => void
  onCountryChange: (country: string) => void
}

export function PppSection({ ppp, table, status, onToggle, onCountryChange }: Props) {
  const toggleId = useId()
  const countryId = useId()
  const factor = computePppFactor(ppp.priceLevel)
  const percent = Math.round((factor - 1) * 100)
  const options = table ? countryOptions(Object.keys(table.levels)) : null

  return (
    <div className="mt-8 pt-6" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
      <div className="flex justify-between items-center gap-3 mb-2">
        <span className="text-sm font-semibold text-[#ccc] tracking-tight">País del cliente</span>
        <label htmlFor={toggleId} className="flex items-center gap-2 text-xs text-[#888] cursor-pointer">
          <input
            id={toggleId}
            type="checkbox"
            checked={ppp.enabled}
            onChange={(e) => onToggle(e.target.checked)}
            className="accent-white"
          />
          Ajustar por país
        </label>
      </div>
      <p className="text-xs text-[#888] mb-3 font-light">
        Adapta el precio por esfuerzo al costo de vida del país del cliente (paridad de poder adquisitivo).
      </p>

      {ppp.enabled && (
        <>
          <label htmlFor={countryId} className="sr-only">País del cliente</label>
          <select
            id={countryId}
            value={ppp.country}
            onChange={(e) => onCountryChange(e.target.value)}
            disabled={!options}
            className="w-full h-11 rounded-lg px-3 text-sm text-white outline-none focus:border-white/30 disabled:opacity-50"
            style={{ background: '#1a1a1a', border: '1px solid rgba(255,255,255,0.08)' }}
          >
            {options ? (
              <>
                <optgroup label="Frecuentes">
                  {options.featured.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
                </optgroup>
                <optgroup label="Todos">
                  {options.rest.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
                </optgroup>
              </>
            ) : (
              <option value={ppp.country}>{countryName(ppp.country)}</option>
            )}
          </select>

          <div className="flex justify-between items-baseline mt-3 text-xs" aria-live="polite">
            <span className="text-[#888] font-light">
              Precios al {Math.round(ppp.priceLevel * 100)}% de EE. UU. · Banco Mundial {ppp.year}
              {status === 'loading' && ' · actualizando…'}
              {(status === 'stale' || status === 'fallback') && ' · sin conexión, dato guardado'}
            </span>
            <span className="text-white font-semibold tabular-nums shrink-0 ml-3">
              ×{factor}{percent !== 0 && <span className="text-[#888] font-normal"> ({percent > 0 ? '+' : ''}{percent}%)</span>}
            </span>
          </div>
          <p className="text-[11px] text-[#555] mt-2 font-light leading-relaxed">
            Factor = √(nivel de precios), entre ×0.6 y ×1.4. No cambia el precio por valor ni tu piso de rentabilidad.
          </p>
        </>
      )}
    </div>
  )
}
