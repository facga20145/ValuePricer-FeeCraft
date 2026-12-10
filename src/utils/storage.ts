import { z } from 'zod'
import {
  clientValueSchema,
  packageConfigsSchema,
  taxConfigSchema,
  VALUE_SHARE_DEFAULT,
  valueLeversSchema,
  valueShareSchema,
} from '../pricing'
import { defaultPackages } from '../data/packages'
import { DEFAULT_TAX_CONFIG } from '../data/taxPresets'
import { BASE_EXCHANGE_RATE, exchangeRateSchema } from '../currency/money'
import type { CalculatorState } from '../types'

const STORAGE_KEY = 'feecraft_history'
const MAX_HISTORY = 5

/** Versión actual del formato de cada cotización guardada. */
export const QUOTE_VERSION = 3

const projectTypeSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  baseHourlyRate: z.number(),
})

const baseStateShape = {
  projectType: projectTypeSchema,
  estimatedHours: z.number(),
  riskBuffer: z.number(),
  valueLevers: valueLeversSchema,
}

const quoteMetaShape = {
  id: z.string(),
  date: z.string(),
  projectName: z.string(),
  suggestedPrice: z.number(),
}

const v2StateShape = {
  ...baseStateShape,
  clientValue: clientValueSchema,
  valueShare: valueShareSchema,
  packages: packageConfigsSchema,
}

/** v3: agrega moneda con tipo de cambio congelado e impuestos. */
const savedQuoteSchema = z.object({
  version: z.literal(QUOTE_VERSION),
  ...quoteMetaShape,
  state: z.object({
    ...v2StateShape,
    exchangeRate: exchangeRateSchema,
    tax: taxConfigSchema,
  }),
})

/** v2: agrega versión, valor para el cliente y paquetes (todo en USD). */
const savedQuoteV2Schema = z.object({
  version: z.literal(2),
  ...quoteMetaShape,
  state: z.object(v2StateShape),
})

/** v1: sin campo de versión. clientValue/valueShare pueden existir en builds de desarrollo. */
const savedQuoteV1Schema = z.object({
  version: z.undefined().optional(),
  ...quoteMetaShape,
  state: z.object({
    ...baseStateShape,
    clientValue: clientValueSchema.optional(),
    valueShare: valueShareSchema.optional(),
  }),
})

export type SavedQuote = z.infer<typeof savedQuoteSchema>

type SavedQuoteV2 = z.infer<typeof savedQuoteV2Schema>

function migrateV1(quote: z.infer<typeof savedQuoteV1Schema>): SavedQuoteV2 {
  return {
    ...quote,
    version: 2,
    state: {
      ...quote.state,
      clientValue: quote.state.clientValue ?? null,
      valueShare: quote.state.valueShare ?? VALUE_SHARE_DEFAULT,
      packages: defaultPackages(quote.state.projectType.id),
    },
  }
}

/** Las cotizaciones v2 estaban en USD y sin impuestos. */
function migrateV2(quote: SavedQuoteV2): SavedQuote {
  return {
    ...quote,
    version: QUOTE_VERSION,
    state: { ...quote.state, exchangeRate: BASE_EXCHANGE_RATE, tax: DEFAULT_TAX_CONFIG },
  }
}

/** Valida una entrada y la lleva al formato actual. null si no se puede leer. */
export function parseSavedQuote(entry: unknown): SavedQuote | null {
  const current = savedQuoteSchema.safeParse(entry)
  if (current.success) return current.data
  const v2 = savedQuoteV2Schema.safeParse(entry)
  if (v2.success) return migrateV2(v2.data)
  const v1 = savedQuoteV1Schema.safeParse(entry)
  if (v1.success) return migrateV2(migrateV1(v1.data))
  return null
}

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
    version: QUOTE_VERSION,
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

/**
 * Lee el historial migrando en memoria las cotizaciones antiguas al formato
 * actual y descartando las corruptas. No escribe: la migración se persiste
 * en el próximo guardado.
 */
export function getHistory(): SavedQuote[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const data: unknown = JSON.parse(raw)
    if (!Array.isArray(data)) return []
    return data.flatMap((entry) => parseSavedQuote(entry) ?? [])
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
