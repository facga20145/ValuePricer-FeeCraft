import type { LeverKey, LeverLevel } from '../types'

export interface LeverInfo {
  key: LeverKey
  label: string
  description: string
  low: string
  mid: string
  high: string
}

export const LEVERS: LeverInfo[] = [
  {
    key: 'businessImpact',
    label: 'Impacto al negocio',
    description: '¿Cuánto dinero genera o ahorra este proyecto?',
    low: 'Bajo', mid: 'Moderado', high: 'Alto',
  },
  {
    key: 'strategicValue',
    label: 'Valor estratégico',
    description: '¿Es crítico para el negocio o solo sería bueno tenerlo?',
    low: 'Nice-to-have', mid: 'Importante', high: 'Crítico',
  },
  {
    key: 'urgency',
    label: 'Urgencia',
    description: '¿Qué tan pronto necesita el cliente el resultado?',
    low: 'Sin prisa', mid: 'Moderado', high: 'Urgente',
  },
  {
    key: 'exclusivity',
    label: 'Exclusividad',
    description: '¿Puede cualquiera hacer esto o eres tú el indicado?',
    low: 'Cualquiera', mid: 'Especializado', high: 'Solo tú',
  },
]

export const LEVER_LABEL = Object.fromEntries(LEVERS.map((l) => [l.key, l.label])) as Record<LeverKey, string>

export const LEVEL_LABEL: Record<LeverLevel, string> = {
  1: 'Muy bajo', 2: 'Bajo', 3: 'Equilibrado', 4: 'Alto', 5: 'Máximo',
}
