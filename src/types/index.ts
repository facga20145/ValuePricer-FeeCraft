import type { ValueLevers } from '../pricing'

export type { LeverLevel, PriceResult, ValueLevers } from '../pricing'

export interface ProjectType {
  id: string
  name: string
  description: string
  baseHourlyRate: number
}

export interface CalculatorState {
  projectType: ProjectType | null
  estimatedHours: number
  riskBuffer: number
  valueLevers: ValueLevers
}
