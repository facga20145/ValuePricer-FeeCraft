import { useId } from 'react'
import {
  VALUE_SHARE_MAX,
  VALUE_SHARE_MIN,
  VALUE_SHARE_RECOMMENDED_MAX,
  VALUE_SHARE_RECOMMENDED_MIN,
} from '../pricing'
import { useMoney } from '../currency/MoneyContext'
import { useI18n } from '../i18n'

interface Props {
  clientValue: number | null
  valueShare: number
  valuePrice: number | null
  onClientValueChange: (value: number | null) => void
  onValueShareChange: (share: number) => void
}

const MAX_DIGITS = 12

export function ClientValueInput({
  clientValue,
  valueShare,
  valuePrice,
  onClientValueChange,
  onValueShareChange,
}: Props) {
  const money = useMoney()
  const { t } = useI18n()
  const valueId = useId()
  const shareId = useId()
  const fillPct = ((valueShare - VALUE_SHARE_MIN) / (VALUE_SHARE_MAX - VALUE_SHARE_MIN)) * 100
  const isRecommended = valueShare >= VALUE_SHARE_RECOMMENDED_MIN && valueShare <= VALUE_SHARE_RECOMMENDED_MAX

  const handleValueChange = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, MAX_DIGITS)
    const parsed = digits ? parseInt(digits, 10) : 0
    onClientValueChange(parsed > 0 ? parsed : null)
  }

  return (
    <div className="mt-8 pt-6" style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
      <div className="flex justify-between items-baseline mb-3">
        <label htmlFor={valueId} className="text-sm font-semibold text-[#ddd] tracking-tight">
          {t.clientValue.label}
        </label>
        <span className="text-[10px] text-[#999] uppercase tracking-widest font-medium">{t.clientValue.optional}</span>
      </div>
      <p id={`${valueId}-hint`} className="text-xs text-[#999] mb-3 font-light">
        {t.clientValue.question}
      </p>

      <div
        className="flex items-center h-11 rounded-lg px-3 focus-within:border-white/30"
        style={{ background: '#1a1a1a', border: '1px solid rgba(255,255,255,0.08)' }}
      >
        <span className="text-[#999] text-xs mr-2 font-medium" aria-hidden>{money.currency}</span>
        <input
          id={valueId}
          type="text"
          inputMode="numeric"
          placeholder={t.clientValue.placeholder}
          aria-describedby={`${valueId}-hint`}
          value={clientValue ?? ''}
          onChange={(e) => handleValueChange(e.target.value)}
          className="flex-1 bg-transparent text-white text-sm outline-none tabular-nums placeholder:text-[#666]"
        />
        <span className="text-[#999] text-xs ml-2" aria-hidden>{t.clientValue.perYear}</span>
      </div>

      {clientValue !== null && (
        <div className="mt-5">
          <div className="flex justify-between items-baseline mb-3">
            <label htmlFor={shareId} className="text-xs text-[#bbb]">
              {t.clientValue.share(valueShare)}
            </label>
            <span className="text-[10px] uppercase tracking-widest font-medium text-[#999]">
              {isRecommended
                ? t.clientValue.recommended
                : t.clientValue.suggested(VALUE_SHARE_RECOMMENDED_MIN, VALUE_SHARE_RECOMMENDED_MAX)}
            </span>
          </div>
          <input
            id={shareId}
            type="range"
            min={VALUE_SHARE_MIN}
            max={VALUE_SHARE_MAX}
            step={1}
            value={valueShare}
            aria-valuetext={`${valueShare}%`}
            onChange={(e) => onValueShareChange(parseInt(e.target.value, 10))}
            style={{
              background: `linear-gradient(to right, rgba(255,255,255,0.8) ${fillPct}%, rgba(255,255,255,0.1) ${fillPct}%)`,
            }}
            className="w-full"
          />
          {valuePrice !== null && (
            <p className="text-xs text-[#999] mt-3 font-light" aria-live="polite">
              {t.clientValue.valuePrice(money.format(valuePrice))}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
