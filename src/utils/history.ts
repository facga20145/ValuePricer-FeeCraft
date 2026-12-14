import { createMoney } from '../currency/money'
import { countryName } from '../ppp/countries'
import { es, type Messages } from '../i18n'
import { projectTypeName } from './quote'
import type { SavedQuote } from './storage'

/** Fecha de una cotización guardada en el idioma actual. */
export function quoteDate(quote: SavedQuote, t: Messages = es): string {
  if (!quote.createdAt) return quote.date
  const date = new Date(quote.createdAt)
  return Number.isNaN(date.getTime())
    ? quote.date
    : date.toLocaleDateString(t.locale, { day: 'numeric', month: 'short', year: 'numeric' })
}

/** Nombre a mostrar: el tipo de proyecto traducido. */
export function quoteTitle(quote: SavedQuote, t: Messages = es): string {
  return projectTypeName(quote.state.projectType, t)
}

/** Sin tildes ni mayúsculas, para buscar "consultoria" y encontrar "Consultoría". */
function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

/** Texto en el que se busca: proyecto, fecha, precio, moneda y país del cliente. */
function searchableText(quote: SavedQuote, t: Messages): string {
  const { state } = quote
  const parts = [
    quoteTitle(quote, t),
    quote.projectName,
    quoteDate(quote, t),
    quote.date,
    createMoney(state.exchangeRate).format(quote.suggestedPrice),
    String(quote.suggestedPrice),
    state.exchangeRate.currency,
  ]
  if (state.ppp.enabled) parts.push(state.ppp.country, countryName(state.ppp.country, t.locale))
  return normalize(parts.join(' '))
}

/** Filtra el historial: cada palabra de la búsqueda tiene que aparecer. */
export function searchHistory(history: SavedQuote[], query: string, t: Messages = es): SavedQuote[] {
  const words = normalize(query).split(/\s+/).filter(Boolean)
  if (words.length === 0) return history
  return history.filter((quote) => {
    const text = searchableText(quote, t)
    return words.every((w) => text.includes(w))
  })
}
