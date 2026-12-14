import type { ReactNode } from 'react'
import { useI18n } from '../i18n'

interface Props {
  /** Controles a la derecha (moneda, idioma). */
  actions?: ReactNode
  currentStep: number
  onStepClick: (step: number) => void
  completedSteps: number[]
}

export function TopNav({ actions, currentStep, onStepClick, completedSteps }: Props) {
  const { t } = useI18n()
  const steps = t.app.steps

  return (
    <header
      className="flex items-center justify-between gap-3 px-4 sm:px-8 py-4"
      style={{
        borderBottom: '1px solid rgba(255,255,255,0.06)',
        background: 'rgba(8,8,8,0.85)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        position: 'sticky',
        top: 0,
        zIndex: 40,
      }}
    >
      <span className="text-white font-semibold text-sm tracking-tight">{t.app.name}</span>

      <nav aria-label={t.app.stepOf(currentStep + 1, steps.length)} className="hidden sm:block">
        <ol className="flex items-center gap-0.5">
          {steps.map((label, i) => {
            const isActive = i === currentStep
            const isAccessible = i === 0 || completedSteps.includes(i - 1)
            return (
              <li key={label}>
                <button
                  type="button"
                  onClick={() => isAccessible && onStepClick(i)}
                  disabled={!isAccessible}
                  aria-current={isActive ? 'step' : undefined}
                  className={`text-xs px-3 py-1.5 rounded-lg font-medium transition-all ${
                    isActive
                      ? 'text-white bg-white/[0.07]'
                      : isAccessible
                      ? 'text-[#999] hover:text-white hover:bg-white/[0.03]'
                      : 'text-[#444] cursor-not-allowed'
                  }`}
                >
                  {label}
                </button>
              </li>
            )
          })}
        </ol>
      </nav>

      {/* En móvil el progreso ya se ve en la tarjeta del wizard: aquí solo van los controles. */}
      <div className="flex items-center gap-2">{actions}</div>
    </header>
  )
}
