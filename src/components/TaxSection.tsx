import { useId, useState } from 'react'
import { TAX_RATE_MAX, type TaxConfig } from '../pricing'
import { TAX_PRESETS, taxPreset } from '../data/taxPresets'
import { useMoney } from '../currency/MoneyContext'
import type { TaxLines } from '../utils/quote'

interface Props {
  tax: TaxConfig
  taxes: TaxLines | null
  onChange: (tax: TaxConfig) => void
}

export function TaxSection({ tax, taxes, onChange }: Props) {
  const money = useMoney()
  const toggleId = useId()
  const countryId = useId()
  const preset = taxPreset(tax.country)

  const selectCountry = (id: string) => {
    const next = taxPreset(id)
    onChange({ ...tax, country: next.id, vatRate: next.vatRate, withholdingRate: next.withholdingRate })
  }

  return (
    <div className="mb-8 pt-8" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
      <div className="flex justify-between items-center mb-5">
        <div className="text-[10px] text-[#666] uppercase tracking-widest font-medium">Impuestos</div>
        <label htmlFor={toggleId} className="flex items-center gap-2 text-xs text-[#888] cursor-pointer">
          <input
            id={toggleId}
            type="checkbox"
            checked={tax.enabled}
            onChange={(e) => onChange({ ...tax, enabled: e.target.checked })}
            className="accent-white"
          />
          Incluir en la cotización
        </label>
      </div>

      {tax.enabled && taxes && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 sm:gap-10">
          <div className="space-y-4">
            <div>
              <label htmlFor={countryId} className="block text-xs text-[#888] mb-1.5">País</label>
              <select
                id={countryId}
                value={tax.country}
                onChange={(e) => selectCountry(e.target.value)}
                className="w-full h-10 rounded-lg px-3 text-sm text-white outline-none focus:border-white/30"
                style={{ background: '#1a1a1a', border: '1px solid rgba(255,255,255,0.08)' }}
              >
                {TAX_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>{p.label}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <PercentInput
                label={`${preset.vatLabel} (%)`}
                value={tax.vatRate}
                onChange={(vatRate) => onChange({ ...tax, vatRate })}
              />
              <PercentInput
                label="Retención (%)"
                value={tax.withholdingRate}
                onChange={(withholdingRate) => onChange({ ...tax, withholdingRate })}
              />
            </div>
            <p className="text-[11px] text-[#555] font-light leading-relaxed">
              Valores de referencia: confírmalos según tu régimen tributario.
            </p>
          </div>

          <dl className="space-y-2.5 text-sm">
            <Row label="Subtotal" value={money.formatLocal(taxes.subtotal)} />
            <Row label={`${taxes.vatLabel} (${taxes.vatRate}%)`} value={`+${money.formatLocal(taxes.vat)}`} />
            <Row label="Total para el cliente" value={money.formatLocal(taxes.totalForClient)} strong />
            {taxes.withholding > 0 && (
              <Row
                label={`${taxes.withholdingLabel} (${taxes.withholdingRate}%)`}
                value={`-${money.formatLocal(taxes.withholding)}`}
              />
            )}
            <div className="pt-2.5" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
              <Row label="Neto que recibes" value={money.formatLocal(taxes.freelancerNet)} strong highlight />
            </div>
            {taxes.vat > 0 && (
              <p className="text-[11px] text-[#555] font-light leading-relaxed">
                El cliente te transfiere {money.formatLocal(taxes.clientPays)}; el {taxes.vatLabel} lo declaras y pagas tú.
              </p>
            )}
          </dl>
        </div>
      )}
    </div>
  )
}

function Row({ label, value, strong, highlight }: { label: string; value: string; strong?: boolean; highlight?: boolean }) {
  return (
    <div className="flex justify-between items-baseline gap-4">
      <dt className={strong ? 'text-[#bbb] font-medium' : 'text-[#888] font-light'}>{label}</dt>
      <dd className={`tabular-nums ${highlight ? 'text-white text-base font-bold' : strong ? 'text-white font-semibold' : 'text-[#aaa]'}`}>
        {value}
      </dd>
    </div>
  )
}

function PercentInput({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const id = useId()
  const [draft, setDraft] = useState<string | null>(null)

  const commit = () => {
    if (draft === null) return
    const parsed = parseFloat(draft.replace(',', '.'))
    if (Number.isFinite(parsed)) onChange(Math.min(TAX_RATE_MAX, Math.max(0, Math.round(parsed * 100) / 100)))
    setDraft(null)
  }

  return (
    <div>
      <label htmlFor={id} className="block text-xs text-[#888] mb-1.5">{label}</label>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        value={draft ?? String(value)}
        onFocus={() => setDraft(String(value))}
        onChange={(e) => setDraft(e.target.value.replace(/[^\d.,]/g, ''))}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        className="w-full h-10 rounded-lg px-3 text-sm text-white tabular-nums outline-none focus:border-white/30"
        style={{ background: '#1a1a1a', border: '1px solid rgba(255,255,255,0.08)' }}
      />
    </div>
  )
}
