import { useId, useState } from 'react'
import { TAX_RATE_MAX, type TaxConfig } from '../pricing'
import { TAX_PRESETS, taxPreset } from '../data/taxPresets'
import { useMoney } from '../currency/MoneyContext'
import { countryName } from '../ppp/countries'
import { useI18n } from '../i18n'
import type { TaxLines } from '../utils/quote'

interface Props {
  tax: TaxConfig
  taxes: TaxLines | null
  onChange: (tax: TaxConfig) => void
}

export function TaxSection({ tax, taxes, onChange }: Props) {
  const money = useMoney()
  const { t } = useI18n()
  const toggleId = useId()
  const countryId = useId()
  const preset = taxPreset(tax.country)

  const selectCountry = (id: string) => {
    const next = taxPreset(id)
    onChange({ ...tax, country: next.id, vatRate: next.vatRate, withholdingRate: next.withholdingRate })
  }

  return (
    <section aria-labelledby={`${toggleId}-title`} className="mb-8 pt-8" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
      <div className="flex justify-between items-center mb-5">
        <h3 id={`${toggleId}-title`} className="text-[10px] text-[#999] uppercase tracking-widest font-medium">{t.taxes.title}</h3>
        <label htmlFor={toggleId} className="flex items-center gap-2 text-xs text-[#bbb] cursor-pointer">
          <input
            id={toggleId}
            type="checkbox"
            checked={tax.enabled}
            onChange={(e) => onChange({ ...tax, enabled: e.target.checked })}
            role="switch"
            className="accent-white"
          />
          {t.taxes.include}
        </label>
      </div>

      {tax.enabled && taxes && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 sm:gap-10">
          <div className="space-y-4">
            <div>
              <label htmlFor={countryId} className="block text-xs text-[#999] mb-1.5">{t.taxes.country}</label>
              <select
                id={countryId}
                value={tax.country}
                onChange={(e) => selectCountry(e.target.value)}
                className="w-full h-10 rounded-lg px-3 text-sm text-white outline-none focus:border-white/30"
                style={{ background: '#1a1a1a', border: '1px solid rgba(255,255,255,0.08)' }}
              >
                {TAX_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>{p.id === 'OTHER' ? t.taxes.other : countryName(p.id, t.locale)}</option>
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
                label={t.taxes.withholdingPct}
                value={tax.withholdingRate}
                onChange={(withholdingRate) => onChange({ ...tax, withholdingRate })}
              />
            </div>
            <p className="text-[11px] text-[#999] font-light leading-relaxed">{t.taxes.reference}</p>
          </div>

          <div className="space-y-2.5 text-sm">
            <dl className="space-y-2.5">
              <Row label={t.taxes.subtotal} value={money.formatLocal(taxes.subtotal)} />
              <Row label={`${taxes.vatLabel} (${taxes.vatRate}%)`} value={`+${money.formatLocal(taxes.vat)}`} />
              <Row label={t.taxes.totalForClient} value={money.formatLocal(taxes.totalForClient)} strong />
              {taxes.withholding > 0 && (
                <Row
                  label={`${taxes.withholdingLabel} (${taxes.withholdingRate}%)`}
                  value={`-${money.formatLocal(taxes.withholding)}`}
                />
              )}
              <Row label={t.taxes.net} value={money.formatLocal(taxes.freelancerNet)} strong highlight />
            </dl>
            {taxes.vat > 0 && (
              <p className="text-[11px] text-[#999] font-light leading-relaxed">
                {t.taxes.clientTransfers(money.formatLocal(taxes.clientPays), taxes.vatLabel)}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

function Row({ label, value, strong, highlight }: { label: string; value: string; strong?: boolean; highlight?: boolean }) {
  return (
    // Dentro de <dl> cada fila debe ser un div con dt/dd directos: el separador va en la propia fila.
    <div
      className={`flex justify-between items-baseline gap-4 ${highlight ? 'pt-2.5' : ''}`}
      style={highlight ? { borderTop: '1px solid rgba(255,255,255,0.06)' } : undefined}
    >
      <dt className={strong ? 'text-[#ccc] font-medium' : 'text-[#999] font-light'}>{label}</dt>
      <dd className={`tabular-nums ${highlight ? 'text-white text-base font-bold' : strong ? 'text-white font-semibold' : 'text-[#bbb]'}`}>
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
      <label htmlFor={id} className="block text-xs text-[#999] mb-1.5">{label}</label>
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
