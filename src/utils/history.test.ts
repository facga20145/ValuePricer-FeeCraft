import { describe, expect, it } from 'vitest'
import { PROJECT_TYPES } from '../data/projectTypes'
import { defaultPackages } from '../data/packages'
import { DEFAULT_TAX_CONFIG } from '../data/taxPresets'
import { BASE_EXCHANGE_RATE } from '../currency/money'
import { DEFAULT_PPP_CONFIG } from '../ppp/priceLevels'
import { en } from '../i18n'
import { QUOTE_VERSION, type SavedQuote } from './storage'
import { quoteDate, quoteTitle, searchHistory } from './history'

const quote = (id: string, typeIndex: number, extra: Partial<SavedQuote['state']> = {}): SavedQuote => ({
  version: QUOTE_VERSION,
  id,
  date: '14/12/2026',
  createdAt: '2026-12-14T15:00:00.000Z',
  projectName: PROJECT_TYPES[typeIndex].name,
  suggestedPrice: 3007,
  state: {
    projectType: PROJECT_TYPES[typeIndex],
    estimatedHours: 40,
    riskBuffer: 20,
    valueLevers: { businessImpact: 3, urgency: 2, exclusivity: 3, strategicValue: 3 },
    clientValue: null,
    valueShare: 15,
    packages: defaultPackages(PROJECT_TYPES[typeIndex].id),
    exchangeRate: BASE_EXCHANGE_RATE,
    tax: DEFAULT_TAX_CONFIG,
    ppp: DEFAULT_PPP_CONFIG,
    ...extra,
  },
})

const history = [
  quote('landing', 0),
  quote('consulting-pe', 4, {
    exchangeRate: { currency: 'PEN', rate: 3.47, date: '2026-12-14' },
    ppp: { enabled: true, country: 'PE', priceLevel: 0.515, year: 2025 },
  }),
  quote('mobile', 5),
]

const ids = (list: SavedQuote[]) => list.map((q) => q.id)

describe('búsqueda en el historial', () => {
  it('sin texto devuelve todo', () => {
    expect(searchHistory(history, '  ')).toEqual(history)
  })

  it('busca por tipo de proyecto sin importar tildes ni mayúsculas', () => {
    expect(ids(searchHistory(history, 'consultoria'))).toEqual(['consulting-pe'])
    expect(ids(searchHistory(history, 'LANDING'))).toEqual(['landing'])
  })

  it('busca por moneda, país del cliente y precio', () => {
    expect(ids(searchHistory(history, 'pen'))).toEqual(['consulting-pe'])
    expect(ids(searchHistory(history, 'perú'))).toEqual(['consulting-pe'])
    expect(ids(searchHistory(history, '3,007'))).toEqual(['landing', 'mobile'])
  })

  it('todas las palabras tienen que coincidir', () => {
    expect(ids(searchHistory(history, 'app pen'))).toEqual([])
    expect(ids(searchHistory(history, 'app movil'))).toEqual(['mobile'])
  })

  it('busca con los nombres del idioma actual', () => {
    expect(ids(searchHistory(history, 'consulting', en))).toEqual(['consulting-pe'])
    expect(ids(searchHistory(history, 'peru', en))).toEqual(['consulting-pe'])
  })
})

describe('textos del historial', () => {
  it('traduce el nombre del proyecto', () => {
    expect(quoteTitle(history[2])).toBe('App Móvil')
    expect(quoteTitle(history[2], en)).toBe('Mobile App')
  })

  it('formatea la fecha en el idioma actual y usa la antigua si no hay ISO', () => {
    expect(quoteDate(history[0], en)).toBe('Dec 14, 2026')
    expect(quoteDate({ ...history[0], createdAt: undefined })).toBe('14/12/2026')
  })
})
