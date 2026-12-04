import { z } from 'zod'
import { clientValueSchema, VALUE_SHARE_DEFAULT, valueLeversSchema, valueShareSchema } from '../pricing'
import type { CalculatorState } from '../types'

const STORAGE_KEY = 'feecraft_history'
const MAX_HISTORY = 5

const savedQuoteSchema = z.object({
  id: z.string(),
  date: z.string(),
  projectName: z.string(),
  suggestedPrice: z.number(),
  state: z.object({
    projectType: z.object({
      id: z.string(),
      name: z.string(),
      description: z.string(),
      baseHourlyRate: z.number(),
    }),
    estimatedHours: z.number(),
    riskBuffer: z.number(),
    valueLevers: valueLeversSchema,
    // Campos agregados en la v2: las cotizaciones anteriores no los tienen.
    clientValue: clientValueSchema.default(null),
    valueShare: valueShareSchema.default(VALUE_SHARE_DEFAULT),
  }),
})

export type SavedQuote = z.infer<typeof savedQuoteSchema>

function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

/** JSON con las claves ordenadas, para comparar sin depender del orden. */
function canonicalJson(value: unknown): string {
  return JSON.stringify(value, (_, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)))
      : v,
  )
}

function sameState(a: CalculatorState, b: CalculatorState): boolean {
  return canonicalJson(a) === canonicalJson(b)
}

/** true si el estado actual ya es la cotización más reciente del historial. */
export function isLatestQuote(history: SavedQuote[], state: CalculatorState): boolean {
  return history[0] !== undefined && sameState(history[0].state, state)
}

/**
 * Guarda la cotización al inicio del historial. Si es idéntica a la más
 * reciente no la duplica. Devuelve el historial actualizado.
 */
export function saveQuote(state: CalculatorState, suggestedPrice: number): SavedQuote[] {
  const history = getHistory()
  if (!state.projectType) return history
  if (isLatestQuote(history, state)) return history

  const newQuote: SavedQuote = {
    id: newId(),
    date: new Date().toLocaleDateString('es-ES'),
    projectName: state.projectType.name,
    suggestedPrice,
    state: { ...state, projectType: state.projectType },
  }

  const updated = [newQuote, ...history].slice(0, MAX_HISTORY)
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated))
  } catch {
    // Modo privado o cuota llena: se mantiene en memoria para esta sesión.
  }
  return updated
}

/** Lee el historial descartando entradas corruptas o con formato desconocido. */
export function getHistory(): SavedQuote[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const data: unknown = JSON.parse(raw)
    if (!Array.isArray(data)) return []
    return data.flatMap((entry) => {
      const parsed = savedQuoteSchema.safeParse(entry)
      return parsed.success ? [parsed.data] : []
    })
  } catch {
    return []
  }
}

export function clearHistory(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Sin acceso a localStorage: no hay nada que borrar.
  }
}
