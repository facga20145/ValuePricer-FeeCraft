import { createContext, useContext } from 'react'
import { en } from './en'
import { es, type Messages } from './es'

export type { Messages }
export { es, en }

export const LOCALES = ['es', 'en'] as const
export type Locale = (typeof LOCALES)[number]

export const MESSAGES: Record<Locale, Messages> = { es, en }

const LOCALE_KEY = 'feecraft_locale'

/** Idioma guardado o, si no hay, el del navegador (español por defecto). */
export function initialLocale(): Locale {
  try {
    const saved = localStorage.getItem(LOCALE_KEY)
    if (saved === 'es' || saved === 'en') return saved
  } catch {
    // Sin localStorage: se usa el del navegador.
  }
  const browser = typeof navigator === 'undefined' ? '' : navigator.language
  return browser.toLowerCase().startsWith('en') ? 'en' : 'es'
}

export function persistLocale(locale: Locale) {
  try {
    localStorage.setItem(LOCALE_KEY, locale)
  } catch {
    // Modo privado: el idioma dura solo esta sesión.
  }
}

export interface I18n {
  locale: Locale
  t: Messages
  setLocale: (locale: Locale) => void
}

export const I18nContext = createContext<I18n>({ locale: 'es', t: es, setLocale: () => {} })

export function useI18n(): I18n {
  return useContext(I18nContext)
}
