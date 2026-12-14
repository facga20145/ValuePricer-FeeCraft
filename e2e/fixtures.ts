import { test as base, expect, type Page } from '@playwright/test'

/** Tipos de cambio fijos para que los montos de las pruebas sean exactos. */
export const RATES = { EUR: 0.9, MXN: 20, PEN: 3.5, COP: 4000, ARS: 1500, CLP: 1000 }
/** Nivel de precios de Perú que devuelve el Banco Mundial simulado. */
export const PERU_LEVEL = { ppp: 1.8025, fx: 3.5 } // 0.515

type ApiMode = 'online' | 'offline'

/**
 * Simula las APIs externas. En modo offline todas fallan, como sin conexión,
 * y la app debe usar los valores incluidos (ppp-fallback.json, tasas de respaldo).
 */
export async function mockApis(page: Page, mode: ApiMode = 'online') {
  const fail = (route: Parameters<Parameters<Page['route']>[1]>[0]) => route.abort('internetdisconnected')

  await page.route('https://api.frankfurter.dev/**', (route) =>
    mode === 'offline'
      ? fail(route)
      : route.fulfill({ json: { amount: 1, base: 'USD', date: '2026-12-14', rates: { EUR: RATES.EUR, MXN: RATES.MXN } } }),
  )
  await page.route('https://open.er-api.com/**', (route) =>
    mode === 'offline'
      ? fail(route)
      : route.fulfill({
          json: { result: 'success', time_last_update_unix: Date.UTC(2026, 11, 14) / 1000, rates: { USD: 1, ...RATES } },
        }),
  )
  await page.route('https://cdn.jsdelivr.net/**', fail)
  await page.route('https://api.worldbank.org/**', (route) => {
    if (mode === 'offline') return fail(route)
    const country = new URL(route.request().url()).pathname.split('/')[3]
    const rows =
      country === 'PE'
        ? [
            { indicator: { id: 'PA.NUS.PPP' }, date: '2025', value: PERU_LEVEL.ppp },
            { indicator: { id: 'PA.NUS.FCRF' }, date: '2025', value: PERU_LEVEL.fx },
          ]
        : null
    return route.fulfill({ json: [{ page: 1, pages: 1, per_page: 50, total: rows?.length ?? 0 }, rows] })
  })
  // Las fuentes de Google no hacen falta y vuelven lentas las pruebas.
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort())
}

interface Fixtures {
  /** Errores de consola y excepciones de la página; cada prueba verifica que quede vacío. */
  consoleErrors: string[]
}

export const test = base.extend<Fixtures>({
  consoleErrors: async ({ page }, use) => {
    const errors: string[] = []
    page.on('console', (m) => {
      // Los fallos de red simulados (modo offline) no son errores de la app.
      if (m.type() === 'error' && !/Failed to load resource|ERR_INTERNET_DISCONNECTED|fonts\./.test(m.text())) {
        errors.push(m.text())
      }
    })
    page.on('pageerror', (e) => errors.push(String(e)))
    await use(errors)
  },
  page: async ({ page }, use) => {
    await mockApis(page)
    await use(page)
  },
})

export { expect }

/** Espacios no separables de Intl → espacio normal, para comparar montos. */
const NBSP = new RegExp(`[${String.fromCharCode(0xa0, 0x202f)}]`, 'g')
export const plain = (s: string | null) => (s ?? '').replace(NBSP, ' ')

/** Recorre el asistente hasta el resultado con un tipo de proyecto y horas. */
export async function completeWizard(page: Page, { project = /SaaS/, hours = '80' } = {}) {
  await page.getByRole('radio', { name: project }).click()
  await expect(page.getByRole('heading', { name: 'Horas estimadas' })).toBeVisible()
  await page.getByLabel('Horas estimadas').fill(hours)
  await page.getByLabel('Horas estimadas').press('Enter')
  await nextStep(page)
  await expect(page.getByRole('heading', { name: 'Valor entregado' })).toBeVisible()
  await nextStep(page)
  await expect(page.getByRole('heading', { name: 'Precio sugerido' })).toBeVisible()
}

/** Botón "Siguiente" visible (escritorio o la barra fija de móvil). */
export async function nextStep(page: Page) {
  await page.getByRole('button', { name: /^(Siguiente|Next)$/ }).locator('visible=true').click()
}

/** Precio sugerido grande de la pantalla de resultado (o el estimado del paso 3). */
export const priceOutput = (page: Page) => page.locator('output').first()
