import { useEffect, useRef, useState } from 'react'
import { FileText, Copy, Check, Bookmark, AlertTriangle } from 'lucide-react'
import type { PriceResult, CalculatorState, PackageConfig } from '../types'
import { formatHours } from '../utils/format'
import { useMoney } from '../currency/MoneyContext'
import type { TaxConfig } from '../pricing'
import {
  buildBreakdown,
  buildProposalText,
  describeExchangeRate,
  describeWarning,
  explainFactors,
  negotiationStats,
  packagesFromState,
  pppCountry,
  taxesFromState,
  valuePricingNote,
} from '../utils/quote'
import { PackageCards } from './PackageCards'
import { TaxSection } from './TaxSection'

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
  const money = useMoney()
  const taxes = taxesFromState(state, result, money)
  const fxNote = describeExchangeRate(money)
  const { suggestedPrice, minPrice, maxPrice, valueMultiplier, totalHours, profitabilityFloor, warnings } = result
  const country = pppCountry(state)
  const breakdown = buildBreakdown(result, money, country)
  const packages = packagesFromState(state, result)
  const factors = explainFactors(result, money, country)
  const note = valuePricingNote(result, money)
  const { positionPercent: rangePercent, floorPositionPercent, marginProtected } = negotiationStats(result)
  const [copyStatus, setCopyStatus] = useState<CopyStatus>('idle')
  const [exporting, setExporting] = useState(false)
  const copyTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const copied = copyStatus === 'copied'

  useEffect(() => () => clearTimeout(copyTimer.current), [])

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(
        buildProposalText(projectName, state.riskBuffer, result, packages, { money, taxes, country }),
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
      // jsPDF pesa ~600 kB: se carga solo cuando se exporta.
      const { exportToPdf } = await import('../utils/exportPdf')
      exportToPdf(projectName, state, result, packages, money, taxes)
      onSave()
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="price-reveal">
      <div className="mb-10 sm:mb-12 pb-10 sm:pb-12" style={{ borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
        <div className="text-[10px] text-[#666] uppercase tracking-widest mb-4 font-medium">Precio sugerido</div>
        <div className="text-6xl sm:text-7xl font-bold text-white tracking-tighter mb-2 leading-none">
          {money.format(suggestedPrice)}
        </div>
        <div className="text-[#555] text-sm font-light mt-2">{projectName}</div>
        {fxNote && <div className="text-[#555] text-xs font-light mt-1">{fxNote}</div>}

        {warnings.length > 0 && (
          <div role="alert" className="mt-6 space-y-2">
            {warnings.map((warning) => (
              <div
                key={warning.kind}
                className="flex gap-2.5 items-start rounded-lg px-3.5 py-3 text-sm text-amber-200"
                style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.3)' }}
              >
                <AlertTriangle size={15} className="shrink-0 mt-0.5 text-amber-400" />
                <span className="font-light leading-relaxed">{describeWarning(warning, money)}</span>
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
        <div>
          <div className="text-[10px] text-[#666] uppercase tracking-widest mb-5 font-medium">Rango de negociación</div>
          <div className="flex justify-between text-sm text-[#888] mb-4 font-light">
            <span>{money.format(minPrice)}</span>
            <span>{money.format(maxPrice)}</span>
          </div>
          <div className="relative h-1 rounded-full" style={{ background: 'rgba(255,255,255,0.08)' }}>
            {floorPositionPercent !== null && (
              <div
                className="absolute inset-y-0 left-0 rounded-l-full"
                style={{ width: `${floorPositionPercent}%`, background: 'rgba(245,158,11,0.45)' }}
                title={`Por debajo de ${money.format(profitabilityFloor)} pierdes rentabilidad`}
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
              <div className="w-3.5 h-3.5 rounded-full bg-white shadow-lg shadow-white/20" style={{ marginTop: 0 }} />
              <div
                className="absolute -top-8 left-1/2 -translate-x-1/2 text-black text-xs font-bold whitespace-nowrap tracking-tight px-2 py-0.5 rounded-md bg-white"
              >
                {money.format(suggestedPrice)}
              </div>
            </div>
          </div>

          <div className="mt-7 space-y-3">
            {[
              { label: 'Margen protegido', value: `${marginProtected}%` },
              { label: 'Piso de rentabilidad', value: money.format(profitabilityFloor) },
              { label: 'Horas totales',    value: formatHours(totalHours) },
              { label: 'Multiplicador',    value: `×${valueMultiplier}` },
            ].map(({ label, value }) => (
              <div key={label} className="flex justify-between items-center">
                <span className="text-xs text-[#666] font-light">{label}</span>
                <span className="text-xs text-[#aaa] font-medium tabular-nums">{value}</span>
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="text-[10px] text-[#666] uppercase tracking-widest mb-5 font-medium">Desglose</div>
          <div className="space-y-3.5">
            {breakdown.map((item, i) => (
              <div key={i} className="flex justify-between items-start">
                <span className="text-sm text-[#888] font-light">{item.label}</span>
                <span className={`text-sm font-semibold tabular-nums tracking-tight ${item.isAdjustment && item.amountValue > 0 ? 'text-white' : 'text-[#aaa]'}`}>
                  {item.amount}
                </span>
              </div>
            ))}
            <div className="flex justify-between items-center pt-3.5" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
              <span className="text-sm font-semibold text-[#aaa] tracking-tight">Total</span>
              <span className="text-base font-bold text-white tabular-nums tracking-tight">{money.format(suggestedPrice)}</span>
            </div>
          </div>
        </div>
      </div>

      <TaxSection tax={state.tax} taxes={taxes} onChange={onTaxChange} />

      <div className="mb-8 pt-8" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
        <div className="text-[10px] text-[#666] uppercase tracking-widest mb-5 font-medium">Por qué este precio</div>
        <ul className="space-y-2.5">
          {factors.map((factor) => (
            <li key={factor.label} className="flex justify-between items-baseline gap-4">
              <span className="text-sm text-[#888] font-light">{factor.label}</span>
              <span className="flex items-baseline gap-3 shrink-0 tabular-nums">
                <span
                  className={`text-sm font-semibold ${
                    factor.direction === 'up' ? 'text-emerald-400' : factor.direction === 'down' ? 'text-rose-400' : 'text-[#777]'
                  }`}
                >
                  {factor.percent}
                </span>
                <span className="text-xs text-[#666] w-20 text-right">{factor.amount}</span>
              </span>
            </li>
          ))}
        </ul>
        {note && <p className="text-xs text-[#777] mt-4 font-light">{note}</p>}
        <p className="text-[11px] text-[#555] mt-4 font-light leading-relaxed">
          El buffer se mide sobre tus horas, las palancas sobre el coste base y el precio por valor sobre el precio por esfuerzo.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-2 pt-6" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
        <button
          onClick={handleExportPdf}
          disabled={exporting}
          className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg bg-white text-black text-sm font-semibold hover:bg-white/90 active:scale-[0.98] disabled:opacity-60 transition-all"
        >
          <FileText size={14} strokeWidth={2} />
          {exporting ? 'Generando…' : 'Exportar PDF'}
        </button>
        <button
          onClick={onSave}
          disabled={isSaved}
          style={{
            background: isSaved ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.02)',
            border: isSaved ? '1px solid rgba(255,255,255,0.15)' : '1px solid rgba(255,255,255,0.06)',
            transition: 'all 0.2s ease',
          }}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium active:scale-[0.98] ${isSaved ? 'text-white cursor-default' : 'text-[#555] hover:text-[#aaa]'}`}
        >
          {isSaved ? <Check size={14} /> : <Bookmark size={14} />}
          {isSaved ? 'Guardado' : 'Guardar'}
        </button>
        <button
          onClick={handleCopy}
          style={{
            background: copied ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.02)',
            border: copied ? '1px solid rgba(255,255,255,0.15)' : '1px solid rgba(255,255,255,0.06)',
            transition: 'all 0.2s ease',
          }}
          className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium active:scale-[0.98] ${copied ? 'text-white' : 'text-[#555] hover:text-[#aaa]'}`}
        >
          {copied ? <Check size={14} /> : <Copy size={14} />}
          {copyStatus === 'copied' ? 'Copiado' : copyStatus === 'error' ? 'No se pudo copiar' : 'Copiar propuesta'}
        </button>
      </div>
    </div>
  )
}
