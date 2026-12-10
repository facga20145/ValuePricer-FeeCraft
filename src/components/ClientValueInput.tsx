import { useId } from 'react'
import {
  VALUE_SHARE_MAX,
  VALUE_SHARE_MIN,
  VALUE_SHARE_RECOMMENDED_MAX,
  VALUE_SHARE_RECOMMENDED_MIN,
} from '../pricing'
import { useMoney } from '../currency/MoneyContext'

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
        <label htmlFor={valueId} className="text-sm font-semibold text-[#ccc] tracking-tight">
          Valor estimado para el cliente
        </label>
        <span className="text-[10px] text-[#666] uppercase tracking-widest font-medium">opcional</span>
      </div>
      <p className="text-xs text-[#888] mb-3 font-light">
        ¿Cuánto gana o ahorra el cliente al año gracias a este proyecto?
      </p>

      <div
        className="flex items-center h-11 rounded-lg px-3 focus-within:border-white/30"
        style={{ background: '#1a1a1a', border: '1px solid rgba(255,255,255,0.08)' }}
      >
        <span className="text-[#666] text-xs mr-2 font-medium">{money.currency}</span>
        <input
          id={valueId}
          type="text"
          inputMode="numeric"
          placeholder="Ej.: 50000"
          value={clientValue ?? ''}
          onChange={(e) => handleValueChange(e.target.value)}
          className="flex-1 bg-transparent text-white text-sm outline-none tabular-nums placeholder:text-[#444]"
        />
        <span className="text-[#666] text-xs ml-2">/año</span>
      </div>

      {clientValue !== null && (
        <div className="mt-5">
          <div className="flex justify-between items-baseline mb-3">
            <label htmlFor={shareId} className="text-xs text-[#aaa]">
              Cobrar el <span className="text-white font-semibold tabular-nums">{valueShare}%</span> de ese valor
            </label>
            <span className="text-[10px] uppercase tracking-widest font-medium text-[#777]">
              {isRecommended ? 'recomendado' : `sugerido ${VALUE_SHARE_RECOMMENDED_MIN}–${VALUE_SHARE_RECOMMENDED_MAX}%`}
            </span>
          </div>
          <input
            id={shareId}
            type="range"
            min={VALUE_SHARE_MIN}
            max={VALUE_SHARE_MAX}
            step={1}
            value={valueShare}
            onChange={(e) => onValueShareChange(parseInt(e.target.value, 10))}
            style={{
              background: `linear-gradient(to right, rgba(255,255,255,0.8) ${fillPct}%, rgba(255,255,255,0.1) ${fillPct}%)`,
            }}
            className="w-full"
          />
          {valuePrice !== null && (
            <p className="text-xs text-[#888] mt-3 font-light">
              Precio por valor: <span className="text-[#ddd] font-medium tabular-nums">{money.format(valuePrice)}</span>
              {' '}— se usa si supera al precio por esfuerzo.
            </p>
          )}
        </div>
      )}
    </div>
  )
}
