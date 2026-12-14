import { useId, useState } from 'react'
import { Plus, X, AlertTriangle } from 'lucide-react'
import {
  normalizePackageMultiplier,
  PACKAGE_DELIVERABLE_MAX_LENGTH,
  PACKAGE_MAX_DELIVERABLES,
  PACKAGE_MULTIPLIER_MAX,
  PACKAGE_MULTIPLIER_MIN,
} from '../pricing'
import type { PackageConfig, PackageQuote } from '../types'
import { useMoney } from '../currency/MoneyContext'
import { useI18n } from '../i18n'

interface Props {
  configs: PackageConfig[]
  quotes: PackageQuote[]
  onChange: (configs: PackageConfig[]) => void
  onReset: () => void
}

export function PackageCards({ configs, quotes, onChange, onReset }: Props) {
  const { t } = useI18n()
  const update = (index: number, patch: Partial<PackageConfig>) =>
    onChange(configs.map((c, i) => (i === index ? { ...c, ...patch } : c)))

  return (
    <div className="mb-10 sm:mb-12">
      <div className="flex justify-between items-baseline mb-5">
        <h3 className="text-[10px] text-[#999] uppercase tracking-widest font-medium">{t.packages.title}</h3>
        <button type="button" onClick={onReset} className="text-xs text-[#999] hover:text-white transition-colors">
          {t.packages.reset}
        </button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {configs.map((config, i) => (
          <PackageCard
            key={config.tier}
            config={config}
            quote={quotes[i]}
            onChange={(patch) => update(i, patch)}
          />
        ))}
      </div>
    </div>
  )
}

interface CardProps {
  config: PackageConfig
  quote: PackageQuote
  onChange: (patch: Partial<PackageConfig>) => void
}

function PackageCard({ config, quote, onChange }: CardProps) {
  const money = useMoney()
  const { t } = useI18n()
  const multiplierId = useId()
  const [draft, setDraft] = useState<string | null>(null)
  const highlighted = config.tier === 'recommended'
  const label = t.packages.labels[config.tier]

  const commitMultiplier = () => {
    if (draft === null) return
    const parsed = parseFloat(draft.replace(',', '.'))
    if (Number.isFinite(parsed)) {
      onChange({ multiplier: Math.round(normalizePackageMultiplier(config.tier, parsed) * 100) / 100 })
    }
    setDraft(null)
  }

  const setDeliverable = (index: number, value: string) =>
    onChange({ deliverables: config.deliverables.map((d, i) => (i === index ? value : d)) })

  const removeDeliverable = (index: number) =>
    onChange({ deliverables: config.deliverables.filter((_, i) => i !== index) })

  const addDeliverable = () => onChange({ deliverables: [...config.deliverables, ''] })

  return (
    <section
      aria-label={label}
      className="rounded-xl p-4 flex flex-col"
      style={{
        background: highlighted ? 'rgba(255,255,255,0.06)' : '#1a1a1a',
        border: highlighted ? '1px solid rgba(255,255,255,0.3)' : '1px solid rgba(255,255,255,0.07)',
      }}
    >
      <div className="flex justify-between items-center mb-3">
        <span className={`text-xs font-semibold uppercase tracking-widest ${highlighted ? 'text-white' : 'text-[#aaa]'}`}>
          {label}
        </span>
        {highlighted && (
          <span className="text-[10px] text-black bg-white rounded px-1.5 py-0.5 font-semibold">{t.packages.suggested}</span>
        )}
      </div>

      <div className="text-3xl font-bold text-white tracking-tight tabular-nums">{money.format(quote.price)}</div>

      <div className="flex items-center gap-1.5 mt-2 mb-4">
        <label htmlFor={multiplierId} className="text-xs text-[#999]">{t.packages.multiplier}</label>
        <input
          id={multiplierId}
          type="text"
          inputMode="decimal"
          aria-describedby={`${multiplierId}-hint`}
          value={draft ?? String(config.multiplier)}
          onFocus={() => setDraft(String(config.multiplier))}
          onChange={(e) => setDraft(e.target.value.replace(/[^\d.,]/g, ''))}
          onBlur={commitMultiplier}
          onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
          className="w-14 bg-transparent text-xs text-[#ccc] tabular-nums outline-none border-b border-white/10 focus:border-white/40"
        />
        <span id={`${multiplierId}-hint`} className="sr-only">
          {t.packages.multiplierRange(PACKAGE_MULTIPLIER_MIN, PACKAGE_MULTIPLIER_MAX)}
        </span>
      </div>

      {quote.belowFloor && (
        <div className="flex gap-1.5 items-start text-[11px] text-amber-300 mb-3">
          <AlertTriangle size={12} className="shrink-0 mt-0.5" />
          <span>{t.packages.belowFloor}</span>
        </div>
      )}

      <ul className="space-y-1.5 flex-1">
        {config.deliverables.map((deliverable, i) => (
          <li key={i} className="group flex items-center gap-1.5">
            <span className="text-[#888] text-xs" aria-hidden>•</span>
            <input
              type="text"
              value={deliverable}
              maxLength={PACKAGE_DELIVERABLE_MAX_LENGTH}
              placeholder={t.packages.deliverable}
              aria-label={t.packages.deliverableLabel(label, i + 1)}
              onChange={(e) => setDeliverable(i, e.target.value)}
              className="flex-1 min-w-0 bg-transparent text-xs text-[#bbb] outline-none border-b border-transparent focus:border-white/20 placeholder:text-[#666]"
            />
            <button
              type="button"
              onClick={() => removeDeliverable(i)}
              aria-label={t.packages.removeDeliverable(deliverable || t.packages.deliverableLabel(label, i + 1), label)}
              className="text-[#888] hover:text-red-400 opacity-70 group-hover:opacity-100 focus:opacity-100 transition-opacity"
            >
              <X size={12} />
            </button>
          </li>
        ))}
      </ul>

      {config.deliverables.length < PACKAGE_MAX_DELIVERABLES && (
        <button
          type="button"
          onClick={addDeliverable}
          className="mt-3 flex items-center gap-1 text-xs text-[#999] hover:text-white transition-colors self-start"
        >
          <Plus size={12} aria-hidden /> {t.packages.addDeliverable}
        </button>
      )}
    </section>
  )
}
