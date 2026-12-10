import { useState } from 'react'
import type { ProjectType } from '../types'
import { PROJECT_TYPES } from '../data/projectTypes'
import { useMoney } from '../currency/MoneyContext'
import { Monitor, ShoppingCart, LayoutDashboard, Terminal, TrendingUp, Smartphone } from 'lucide-react'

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

export function ProjectTypeSelector({ selected, onSelect }: Props) {
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const money = useMoney()

  return (
    <div>
      <h1 className="text-3xl sm:text-4xl font-bold text-white mb-2 tracking-tight leading-tight">
        Tipo de proyecto
      </h1>
      <p className="text-[#888] text-sm mb-8 font-light">
        Selecciona el que mejor describe el trabajo.
      </p>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {PROJECT_TYPES.map((type) => {
          const isSelected = selected?.id === type.id
          const isHovered  = hoveredId === type.id
          const Icon       = ICONS[type.id] ?? Monitor

          return (
            <button
              key={type.id}
              onClick={() => onSelect(type)}
              onMouseEnter={() => setHoveredId(type.id)}
              onMouseLeave={() => setHoveredId(null)}
              style={{
                cursor: 'pointer',
                textAlign: 'left',
                padding: '1rem',
                borderRadius: '0.75rem',
                transition: 'all 0.18s cubic-bezier(0.16,1,0.3,1)',
                background: isSelected
                  ? 'rgba(255,255,255,0.09)'
                  : isHovered
                  ? '#202020'
                  : '#1a1a1a',
                border: isSelected
                  ? '1px solid rgba(255,255,255,0.3)'
                  : isHovered
                  ? '1px solid rgba(255,255,255,0.15)'
                  : '1px solid rgba(255,255,255,0.07)',
                transform: isSelected
                  ? 'translateY(-2px)'
                  : isHovered
                  ? 'translateY(-1px)'
                  : 'translateY(0)',
                boxShadow: isSelected
                  ? '0 8px 24px rgba(0,0,0,0.5)'
                  : isHovered
                  ? '0 4px 16px rgba(0,0,0,0.3)'
                  : 'none',
              }}
            >
              <Icon
                size={17}
                style={{
                  marginBottom: '0.875rem',
                  color: isSelected ? '#fff' : isHovered ? '#aaa' : '#666',
                  transition: 'color 0.15s ease',
                }}
              />
              <div style={{
                fontWeight: 600,
                fontSize: '0.875rem',
                marginBottom: '0.25rem',
                letterSpacing: '-0.01em',
                color: isSelected ? '#fff' : isHovered ? '#ddd' : '#bbb',
                transition: 'color 0.15s ease',
              }}>
                {type.name}
              </div>
              <div style={{
                fontSize: '0.75rem',
                color: '#777',
                marginBottom: '0.75rem',
                lineHeight: 1.5,
                fontWeight: 300,
              }} className="hidden sm:block">
                {type.description}
              </div>
              <div style={{
                fontSize: '0.75rem',
                fontWeight: 500,
                color: isSelected ? 'rgba(255,255,255,0.7)' : '#666',
                transition: 'color 0.15s ease',
              }}>
                {money.formatRate(type.baseHourlyRate)}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
