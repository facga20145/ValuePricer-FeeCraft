import { useEffect, useRef, useState } from 'react'
import { FileText, Copy, Check, Bookmark, AlertTriangle, Eye, EyeOff } from 'lucide-react'
import type { PriceResult, CalculatorState, PackageConfig } from '../types'
import { formatHours } from '../utils/format'
import type { TaxConfig } from '../pricing'
import { useI18n } from '../i18n'
import {
  buildBreakdown,
  buildProposalText,
  describeExchangeRate,
  describeWarning,
  explainFactors,
  negotiationStats,
  packagesFromState,
  quoteContext,
  taxesFromState,
  valuePricingNote,
} from '../utils/quote'
import { PackageCards } from './PackageCards'
import { TaxSection } from './TaxSection'
import { PdfPreview } from './PdfPreview'

interface Props {
  result: PriceResult
  state: CalculatorState
  projectName: string
  isSaved: boolean
  onSave: () => void
  onPackagesChange: (packages: PackageConfig[]) => void
  onPackagesReset: () => void
  onTaxChange: (tax: TaxConfig) => void
}

type CopyStatus = 'idle' | 'copied' | 'error'

const sectionLabel = 'text-[10px] text-[#999] uppercase tracking-widest mb-5 font-medium'

const secondaryButton = (active: boolean) =>
  `flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium active:scale-[0.98] border transition-all ${
    active ? 'bg-white/[0.06] border-white/15 text-white' : 'bg-white/[0.02] border-white/10 text-[#bbb] hover:text-white'
  }`

export function PriceSummary({
  result,
  state,
  projectName,
  isSaved,
  onSave,
  onPackagesChange,
  onPackagesReset,
  onTaxChange,
}: Props) {
  const { t } = useI18n()
  const ctx = quoteContext(state, t)
  const { money } = ctx
  const taxes = taxesFromState(state, result, ctx)
  const fxNote = describeExchangeRate(money, t)
  const { suggestedPrice, minPrice, maxPrice, valueMultiplier, totalHours, profitabilityFloor, warnings } = result
  const breakdown = buildBreakdown(result, ctx)
  const packages = packagesFromState(state, result)
  const factors = explainFactors(result, ctx)
  const note = valuePricingNote(result, ctx)
  const { positionPercent: rangePercent, floorPositionPercent, marginProtected } = negotiationStats(result)
  const [copyStatus, setCopyStatus] = useState<CopyStatus>('idle')
  const [exporting, setExporting] = useState(false)
  const [showPreview, setShowPreview] = useState(false)
  const copyTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const copied = copyStatus === 'copied'
  const pdfInput = { projectName, state, result, packages, taxes, t }

  useEffect(() => () => clearTimeout(copyTimer.current), [])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(
        buildProposalText(projectName, state.riskBuffer, result, packages, { ...ctx, taxes }),
      )
      setCopyStatus('copied')
    } catch {
      setCopyStatus('error')
    }
    clearTimeout(copyTimer.current)
    copyTimer.current = setTimeout(() => setCopyStatus('idle'), 2000)
  }

  const handleExportPdf = async () => {
    setExporting(true)
    try {
      // jsPDF pesa ~600 kB: se carga solo cuando se exporta o se previsualiza.
      const { exportToPdf } = await import('../utils/exportPdf')
      exportToPdf(pdfInput)
      onSave()
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="price-reveal">
      <div className="mb-10 sm:mb-12 pb-10 sm:pb-12" style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
        <h2 id="step-title" tabIndex={-1} data-step-heading className="text-[10px] text-[#999] uppercase tracking-widest mb-4 font-medium outline-none">
          {t.summary.suggestedPrice}
        </h2>
        <output aria-live="polite" aria-atomic="true" className="block text-6xl sm:text-7xl font-bold text-white tracking-tighter mb-2 leading-none">
          <span className="sr-only">{t.summary.suggestedPrice}: </span>
          {money.format(suggestedPrice)}
        </output>
        <div className="text-[#aaa] text-sm font-light mt-2">{projectName}</div>
        {fxNote && <div className="text-[#999] text-xs font-light mt-1">{fxNote}</div>}

        {warnings.length > 0 && (
          <div role="alert" className="mt-6 space-y-2">
            {warnings.map((warning) => (
              <div
                key={warning.kind}
                className="flex gap-2.5 items-start rounded-lg px-3.5 py-3 text-sm text-amber-200"
                style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.3)' }}
              >
                <AlertTriangle size={15} aria-hidden className="shrink-0 mt-0.5 text-amber-400" />
                <span className="font-light leading-relaxed">{describeWarning(warning, ctx)}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <PackageCards
        configs={state.packages}
        quotes={packages}
        onChange={onPackagesChange}
        onReset={onPackagesReset}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 sm:gap-10 mb-8">
        <section aria-labelledby="range-title">
          <h3 id="range-title" className={sectionLabel}>{t.summary.negotiationRange}</h3>
          <div className="flex justify-between text-sm text-[#bbb] mb-4 font-light">
            <span>{money.format(minPrice)}</span>
            <span>{money.format(maxPrice)}</span>
          </div>
          <div className="relative h-1 rounded-full" style={{ background: 'rgba(255,255,255,0.08)' }} aria-hidden>
            {floorPositionPercent !== null && (
              <div
                className="absolute inset-y-0 left-0 rounded-l-full"
                style={{ width: `${floorPositionPercent}%`, background: 'rgba(245,158,11,0.45)' }}
                title={t.summary.belowFloorHint(money.format(profitabilityFloor))}
              />
            )}
            <div
              className="absolute inset-y-0 left-0 rounded-full"
              style={{
                width: `${rangePercent}%`,
                background: 'rgba(255,255,255,0.5)',
                transition: 'width 0.3s ease',
              }}
            />
            <div
              className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2"
              style={{ left: `${rangePercent}%`, transition: 'left 0.3s ease' }}
            >
              <div className="w-3.5 h-3.5 rounded-full bg-white shadow-lg shadow-white/20" />
              <div className="absolute -top-8 left-1/2 -translate-x-1/2 text-black text-xs font-bold whitespace-nowrap tracking-tight px-2 py-0.5 rounded-md bg-white">
                {money.format(suggestedPrice)}
              </div>
            </div>
          </div>

          <dl className="mt-7 space-y-3">
            {[
              { label: t.summary.marginProtected, value: `${marginProtected}%` },
              { label: t.summary.floor, value: money.format(profitabilityFloor) },
              { label: t.summary.totalHours, value: formatHours(totalHours) },
              { label: t.summary.multiplier, value: `×${valueMultiplier}` },
            ].map(({ label, value }) => (
              <div key={label} className="flex justify-between items-center">
                <dt className="text-xs text-[#999] font-light">{label}</dt>
                <dd className="text-xs text-[#ccc] font-medium tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="breakdown-title">
          <h3 id="breakdown-title" className={sectionLabel}>{t.summary.breakdown}</h3>
          <dl className="space-y-3.5">
            {breakdown.map((item) => (
              <div key={item.label} className="flex justify-between items-start gap-4">
                <dt className="text-sm text-[#aaa] font-light">{item.label}</dt>
                <dd className={`text-sm font-semibold tabular-nums tracking-tight ${item.isAdjustment && item.amountValue > 0 ? 'text-white' : 'text-[#ccc]'}`}>
                  {item.amount}
                </dd>
              </div>
            ))}
            <div className="flex justify-between items-center pt-3.5" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
              <dt className="text-sm font-semibold text-[#ccc] tracking-tight">{t.summary.total}</dt>
              <dd className="text-base font-bold text-white tabular-nums tracking-tight">{money.format(suggestedPrice)}</dd>
            </div>
          </dl>
        </section>
      </div>

      <TaxSection tax={state.tax} taxes={taxes} onChange={onTaxChange} />

      <section aria-labelledby="why-title" className="mb-8 pt-8" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
        <h3 id="why-title" className={sectionLabel}>{t.summary.whyThisPrice}</h3>
        <ul className="space-y-2.5">
          {factors.map((factor) => (
            <li key={factor.label} className="flex justify-between items-baseline gap-4">
              <span className="text-sm text-[#aaa] font-light">{factor.label}</span>
              <span className="flex items-baseline gap-3 shrink-0 tabular-nums">
                <span
                  className={`text-sm font-semibold ${
                    factor.direction === 'up' ? 'text-emerald-400' : factor.direction === 'down' ? 'text-rose-400' : 'text-[#999]'
                  }`}
                >
                  {factor.percent}
                </span>
                <span className="text-xs text-[#999] w-20 text-right">{factor.amount}</span>
              </span>
            </li>
          ))}
        </ul>
        {note && <p className="text-xs text-[#aaa] mt-4 font-light">{note}</p>}
        <p className="text-[11px] text-[#999] mt-4 font-light leading-relaxed">{t.summary.whyFootnote}</p>
      </section>

      <div className="flex flex-col sm:flex-row gap-2 pt-6" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
        <button
          type="button"
          onClick={handleExportPdf}
          disabled={exporting}
          className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg bg-white text-black text-sm font-semibold hover:bg-white/90 active:scale-[0.98] disabled:opacity-60 transition-all"
        >
          <FileText size={14} strokeWidth={2} aria-hidden />
          {exporting ? t.summary.exporting : t.summary.exportPdf}
        </button>
        <button
          type="button"
          onClick={() => setShowPreview((v) => !v)}
          aria-expanded={showPreview}
          aria-controls="pdf-preview"
          className={secondaryButton(showPreview)}
        >
          {showPreview ? <EyeOff size={14} aria-hidden /> : <Eye size={14} aria-hidden />}
          {showPreview ? t.summary.hidePreview : t.summary.preview}
        </button>
        <button type="button" onClick={onSave} disabled={isSaved} className={`${secondaryButton(isSaved)} ${isSaved ? 'cursor-default' : ''}`}>
          {isSaved ? <Check size={14} aria-hidden /> : <Bookmark size={14} aria-hidden />}
          {isSaved ? t.summary.saved : t.summary.save}
        </button>
        <button type="button" onClick={handleCopy} className={secondaryButton(copied)}>
          {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
          <span aria-live="polite">
            {copyStatus === 'copied' ? t.summary.copied : copyStatus === 'error' ? t.summary.copyError : t.summary.copy}
          </span>
        </button>
      </div>

      {showPreview && <PdfPreview id="pdf-preview" input={pdfInput} />}
    </div>
  )
}
