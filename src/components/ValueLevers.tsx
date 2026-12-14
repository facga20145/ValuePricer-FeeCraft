import type { ReactNode } from 'react'
import type { LeverLevel, ValueLevers as ValueLeversType } from '../types'
import { LEVER_MAX, LEVER_MIN } from '../pricing'
import { LEVEL_LABEL, LEVERS } from '../data/levers'
import { useMoney } from '../currency/MoneyContext'
import { ClientValueInput } from './ClientValueInput'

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
  const handleChange = (key: keyof ValueLeversType, value: number) => {
    // El input range (min 1, max 5, step 1) solo produce niveles válidos.
    onChange({ ...levers, [key]: value as LeverLevel })
  }

  return (
    <div className="max-w-lg mx-auto">
      <h2 className="text-2xl sm:text-3xl font-bold text-white mb-1.5 tracking-tight">Valor entregado</h2>
      <p className="text-[#888] text-sm mb-8 font-light">
        Ajusta el precio más allá del tiempo invertido.
      </p>

      <div className="space-y-7">
        {LEVERS.map(({ key, label, description, low, mid, high }) => {
          const val = levers[key]
          const fillPct = ((val - LEVER_MIN) / (LEVER_MAX - LEVER_MIN)) * 100

          return (
            <div key={key}>
              <div className="flex justify-between items-baseline mb-3">
                <div>
                  <span className="text-sm font-semibold text-[#ccc] tracking-tight">{label}</span>
                  <span className="hidden sm:inline text-xs text-[#888] ml-2 font-light">{description}</span>
                </div>
                <span
                  className="text-xs text-[#999] shrink-0 ml-3 tabular-nums"
                  style={{ transition: 'all 0.2s ease' }}
                >
                  {LEVEL_LABEL[val]}
                </span>
              </div>

              <input
                type="range"
                min={LEVER_MIN}
                max={LEVER_MAX}
                step={1}
                value={val}
                onChange={(e) => handleChange(key, parseInt(e.target.value, 10))}
                style={{
                  background: `linear-gradient(to right, rgba(255,255,255,0.8) ${fillPct}%, rgba(255,255,255,0.1) ${fillPct}%)`,
                  transition: 'background 0.15s ease',
                }}
                className="w-full"
              />

              <div className="flex justify-between text-[10px] text-[#666] uppercase tracking-widest mt-2 font-medium">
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
            <div className="text-[10px] text-[#888] uppercase tracking-widest mb-2 font-medium">Precio estimado</div>
            <div className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
              {money.format(previewPrice)}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] text-[#888] uppercase tracking-widest mb-2 font-medium">Multiplicador</div>
            <div className="text-2xl font-light text-[#aaa] tracking-tight">×{valueMultiplier}</div>
          </div>
        </div>
      )}
    </div>
  )
}
