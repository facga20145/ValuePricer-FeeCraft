import { useRef, type KeyboardEvent } from 'react'
import { Monitor, ShoppingCart, LayoutDashboard, Terminal, TrendingUp, Smartphone } from 'lucide-react'
import type { ProjectType } from '../types'
import { PROJECT_TYPES } from '../data/projectTypes'
import { useMoney } from '../currency/MoneyContext'
import { useI18n } from '../i18n'
import { StepHeading } from './StepHeading'

interface Props {
  selected: ProjectType | null
  onSelect: (type: ProjectType) => void
}

const ICONS: Record<string, React.ElementType> = {
  landing:    Monitor,
  ecommerce:  ShoppingCart,
  saas:       LayoutDashboard,
  api:        Terminal,
  consulting: TrendingUp,
  mobile:     Smartphone,
}

/** Grupo de opciones con navegación por flechas (patrón radiogroup de WAI-ARIA). */
export function ProjectTypeSelector({ selected, onSelect }: Props) {
  const money = useMoney()
  const { t } = useI18n()
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const selectedIndex = PROJECT_TYPES.findIndex((type) => type.id === selected?.id)
  const focusableIndex = selectedIndex === -1 ? 0 : selectedIndex

  const handleKeyDown = (e: KeyboardEvent, index: number) => {
    const last = PROJECT_TYPES.length - 1
    const next =
      e.key === 'ArrowRight' || e.key === 'ArrowDown' ? (index === last ? 0 : index + 1)
      : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? (index === 0 ? last : index - 1)
      : e.key === 'Home' ? 0
      : e.key === 'End' ? last
      : null
    if (next === null) return
    e.preventDefault()
    buttons.current[next]?.focus()
  }

  return (
    <div>
      <StepHeading level={1} title={t.projectTypes.title} subtitle={t.projectTypes.subtitle} id="step-title" />

      <div role="radiogroup" aria-labelledby="step-title" className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {PROJECT_TYPES.map((type, index) => {
          const isSelected = selected?.id === type.id
          const Icon = ICONS[type.id] ?? Monitor
          const text = t.projectTypes.types[type.id] ?? type

          return (
            <button
              key={type.id}
              ref={(el) => { buttons.current[index] = el }}
              type="button"
              role="radio"
              aria-checked={isSelected}
              tabIndex={index === focusableIndex ? 0 : -1}
              onClick={() => onSelect(type)}
              onKeyDown={(e) => handleKeyDown(e, index)}
              className={`group text-left p-4 rounded-xl cursor-pointer transition-all duration-200 ${
                isSelected
                  ? 'bg-white/[0.09] border border-white/30 -translate-y-0.5 shadow-[0_8px_24px_rgba(0,0,0,0.5)]'
                  : 'bg-[#1a1a1a] border border-white/[0.07] hover:bg-[#202020] hover:border-white/15 hover:-translate-y-px'
              }`}
            >
              <Icon
                size={17}
                aria-hidden
                className={`mb-3.5 transition-colors ${isSelected ? 'text-white' : 'text-[#8f8f8f] group-hover:text-[#bbb]'}`}
              />
              <div className={`font-semibold text-sm mb-1 tracking-tight transition-colors ${isSelected ? 'text-white' : 'text-[#ccc] group-hover:text-[#ddd]'}`}>
                {text.name}
              </div>
              <div className="hidden sm:block text-xs text-[#999] mb-3 leading-normal font-light">
                {text.description}
              </div>
              <div className={`text-xs font-medium transition-colors ${isSelected ? 'text-white/80' : 'text-[#8f8f8f]'}`}>
                <span className="sr-only">{t.projectTypes.rate(money.formatRate(type.baseHourlyRate))}</span>
                <span aria-hidden>{money.formatRate(type.baseHourlyRate)}</span>
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
