import { useId, type ReactNode } from 'react'
import type { LeverLevel, ValueLevers as ValueLeversType } from '../types'
import { LEVER_MAX, LEVER_MIN } from '../pricing'
import { LEVER_ORDER } from '../data/levers'
import { useMoney } from '../currency/MoneyContext'
import { useI18n } from '../i18n'
import { ClientValueInput } from './ClientValueInput'
import { StepHeading } from './StepHeading'

interface Props {
  levers: ValueLeversType
  onChange: (levers: ValueLeversType) => void
  clientValue: number | null
  valueShare: number
  valuePrice: number | null
  onClientValueChange: (value: number | null) => void
  onValueShareChange: (share: number) => void
  previewPrice?: number
  valueMultiplier?: number
  /** Controles extra antes del precio estimado (ajuste por país). */
  children?: ReactNode
}

export function ValueLevers({
  levers,
  onChange,
  clientValue,
  valueShare,
  valuePrice,
  onClientValueChange,
  onValueShareChange,
  previewPrice,
  valueMultiplier,
  children,
}: Props) {
  const money = useMoney()
  const { t } = useI18n()
  const baseId = useId()
  const handleChange = (key: keyof ValueLeversType, value: number) => {
    // El input range (min 1, max 5, step 1) solo produce niveles válidos.
    onChange({ ...levers, [key]: value as LeverLevel })
  }

  return (
    <div className="max-w-lg mx-auto">
      <StepHeading title={t.levers.title} subtitle={t.levers.subtitle} />

      <div className="space-y-7">
        {LEVER_ORDER.map((key) => {
          const { label, description, low, mid, high } = t.levers.items[key]
          const val = levers[key]
          const fillPct = ((val - LEVER_MIN) / (LEVER_MAX - LEVER_MIN)) * 100
          const id = `${baseId}-${key}`

          return (
            <div key={key}>
              <div className="flex justify-between items-baseline mb-3">
                <div>
                  <label htmlFor={id} className="text-sm font-semibold text-[#ddd] tracking-tight">{label}</label>
                  <span id={`${id}-desc`} className="hidden sm:inline text-xs text-[#999] ml-2 font-light">{description}</span>
                </div>
                <span className="text-xs text-[#bbb] shrink-0 ml-3 tabular-nums" aria-hidden>
                  {t.levers.levels[val]}
                </span>
              </div>

              <input
                id={id}
                type="range"
                min={LEVER_MIN}
                max={LEVER_MAX}
                step={1}
                value={val}
                aria-describedby={`${id}-desc`}
                aria-valuetext={t.levers.valueText(val, t.levers.levels[val])}
                onChange={(e) => handleChange(key, parseInt(e.target.value, 10))}
                style={{
                  background: `linear-gradient(to right, rgba(255,255,255,0.8) ${fillPct}%, rgba(255,255,255,0.1) ${fillPct}%)`,
                  transition: 'background 0.15s ease',
                }}
                className="w-full"
              />

              <div className="flex justify-between text-[10px] text-[#999] uppercase tracking-widest mt-2 font-medium" aria-hidden>
                <span>{low}</span>
                <span>{mid}</span>
                <span>{high}</span>
              </div>
            </div>
          )
        })}
      </div>

      <ClientValueInput
        clientValue={clientValue}
        valueShare={valueShare}
        valuePrice={valuePrice}
        onClientValueChange={onClientValueChange}
        onValueShareChange={onValueShareChange}
      />

      {children}

      {previewPrice !== undefined && valueMultiplier !== undefined && (
        <div
          className="mt-8 pt-6 flex items-end justify-between price-reveal"
          style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}
        >
          <div>
            <div className="text-[10px] text-[#999] uppercase tracking-widest mb-2 font-medium">{t.levers.estimatedPrice}</div>
            <output aria-live="polite" aria-atomic="true" className="block text-3xl sm:text-4xl font-bold text-white tracking-tight">
              {money.format(previewPrice)}
            </output>
          </div>
          <div className="text-right">
            <div className="text-[10px] text-[#999] uppercase tracking-widest mb-2 font-medium">{t.levers.multiplier}</div>
            <div className="text-2xl font-light text-[#bbb] tracking-tight">×{valueMultiplier}</div>
          </div>
        </div>
      )}
    </div>
  )
}
