import { useId, useState } from 'react'
import {
  computeTotalHours,
  HOURS_MAX,
  HOURS_MIN,
  RECOMMENDED_RISK_BUFFER,
  RISK_BUFFER_OPTIONS,
} from '../pricing'
import { formatHours } from '../utils/format'
import { useI18n } from '../i18n'
import { StepHeading } from './StepHeading'

interface Props {
  hours: number
  riskBuffer: number
  onHoursChange: (hours: number) => void
  onBufferChange: (buffer: number) => void
}

const PRESETS = [20, 40, 80, 160]

const optionClass = (active: boolean) =>
  `rounded-lg text-xs font-medium transition-all border ${
    active
      ? 'bg-white/[0.09] border-white/25 text-white'
      : 'bg-[#1a1a1a] border-white/[0.07] text-[#999] hover:bg-[#222] hover:text-[#ccc]'
  }`

const stepButtonClass =
  'w-11 h-11 flex items-center justify-center rounded-lg text-[#999] text-xl bg-[#1a1a1a] border border-white/[0.08] hover:text-white hover:border-white/25 hover:bg-[#222] active:scale-95 shrink-0 select-none transition-all disabled:opacity-30'

export function HoursEstimator({ hours, riskBuffer, onHoursChange, onBufferChange }: Props) {
  const { t } = useI18n()
  const inputId = useId()
  const bufferId = useId()
  // null = mostrando el valor actual; string = el usuario está escribiendo.
  const [draft, setDraft] = useState<string | null>(null)
  const totalHours = computeTotalHours(hours, riskBuffer)
  const clamp = (v: number) => Math.min(HOURS_MAX, Math.max(HOURS_MIN, v))

  const commitDraft = () => {
    if (draft === null) return
    const parsed = parseInt(draft, 10)
    if (!isNaN(parsed) && parsed > 0) onHoursChange(clamp(parsed))
    setDraft(null)
  }

  return (
    <div className="max-w-lg mx-auto">
      <StepHeading title={t.hours.title} subtitle={t.hours.subtitle} />

      <div className="mb-8">
        <div className="flex items-center gap-2 mb-3">
          <button
            type="button"
            onClick={() => onHoursChange(clamp(hours - 10))}
            disabled={hours <= HOURS_MIN}
            aria-label={t.hours.decrease}
            className={stepButtonClass}
          >
            <span aria-hidden>−</span>
          </button>

          <label
            htmlFor={inputId}
            className="flex-1 h-11 flex items-center justify-center rounded-lg bg-[#1a1a1a] border border-white/[0.08] focus-within:border-white/30 cursor-text transition-all"
          >
            <span className="sr-only">{t.hours.inputLabel}</span>
            <input
              id={inputId}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              placeholder="—"
              value={draft ?? (hours > 0 ? String(hours) : '')}
              onFocus={(e) => { setDraft(hours > 0 ? String(hours) : ''); e.currentTarget.select() }}
              onChange={(e) => {
                // Se aplica al escribir (para habilitar "Siguiente" de inmediato);
                // el borrador conserva lo tecleado hasta salir del campo.
                const digits = e.target.value.replace(/\D/g, '').slice(0, 4)
                setDraft(digits)
                const parsed = parseInt(digits, 10)
                if (parsed > 0) onHoursChange(clamp(parsed))
              }}
              onBlur={commitDraft}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur()
                if (e.key === 'ArrowUp') { e.preventDefault(); onHoursChange(clamp(hours + 1)); setDraft(null) }
                if (e.key === 'ArrowDown') { e.preventDefault(); onHoursChange(clamp(hours - 1)); setDraft(null) }
              }}
              aria-describedby={hours > 0 && riskBuffer > 0 ? `${inputId}-total` : undefined}
              style={{ width: `${Math.max(1, (draft ?? String(hours || '')).length) + 0.5}ch` }}
              className="bg-transparent text-center text-xl font-bold text-white outline-none tracking-tight placeholder:text-[#555]"
            />
            {hours > 0 && <span className="text-xl font-bold text-[#999] pointer-events-none" aria-hidden>h</span>}
          </label>

          <button
            type="button"
            onClick={() => onHoursChange(clamp(hours + 10))}
            disabled={hours >= HOURS_MAX}
            aria-label={t.hours.increase}
            className={stepButtonClass}
          >
            <span aria-hidden>+</span>
          </button>
        </div>

        <div role="group" aria-label={t.hours.presets} className="flex gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onHoursChange(p)}
              aria-pressed={hours === p}
              className={`flex-1 py-1.5 ${optionClass(hours === p)}`}
            >
              {p}h
            </button>
          ))}
        </div>

        {hours > 0 && riskBuffer > 0 && (
          <p id={`${inputId}-total`} className="text-xs text-[#999] mt-3 font-light">
            {t.hours.totalWithBuffer} <span className="text-[#ccc]">{formatHours(totalHours)}</span>
          </p>
        )}
      </div>

      <div className="pt-6" style={{ borderTop: '1px solid rgba(255,255,255,0.07)' }}>
        <div className="flex items-baseline justify-between mb-5">
          <div>
            <div id={bufferId} className="text-sm font-semibold text-[#ddd] tracking-tight">{t.hours.buffer}</div>
            <div className="text-xs text-[#999] mt-0.5 font-light">{t.hours.bufferHint}</div>
          </div>
          {riskBuffer === RECOMMENDED_RISK_BUFFER && (
            <span className="text-[10px] text-[#999] uppercase tracking-widest font-medium">{t.hours.recommended}</span>
          )}
        </div>

        <div role="group" aria-labelledby={bufferId} className="grid grid-cols-5 gap-1.5">
          {RISK_BUFFER_OPTIONS.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => onBufferChange(value)}
              aria-pressed={riskBuffer === value}
              className={`py-2.5 ${optionClass(riskBuffer === value)}`}
            >
              +{value}%
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
