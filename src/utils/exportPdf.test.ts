import { describe, expect, it } from 'vitest'
import { PROJECT_TYPES } from '../data/projectTypes'
import { en } from '../i18n'
import { pdfFileName } from './exportPdf'

describe('pdfFileName', () => {
  it('genera nombres de archivo seguros para todos los tipos de proyecto', () => {
    expect(PROJECT_TYPES.map((t) => pdfFileName(t.name))).toEqual([
      'cotizacion-landing-page.pdf',
      'cotizacion-e-commerce.pdf',
      'cotizacion-saas-web-app.pdf',
      'cotizacion-api-backend.pdf',
      'cotizacion-consultoria.pdf',
      'cotizacion-app-movil.pdf',
    ])
  })

  it('maneja nombres vacíos o solo con símbolos', () => {
    expect(pdfFileName('')).toBe('cotizacion.pdf')
    expect(pdfFileName(' / ')).toBe('cotizacion.pdf')
  })

  it('usa el nombre del idioma', () => {
    expect(pdfFileName('Mobile App', en)).toBe('quote-mobile-app.pdf')
  })
})
