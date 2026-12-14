import { readFileSync } from 'node:fs'
import { completeWizard, expect, nextStep, test } from './fixtures'

test.afterEach(({ consoleErrors }) => {
  expect(consoleErrors).toEqual([])
})

const openHistory = (page: import('@playwright/test').Page) =>
  page.getByRole('button', { name: /^historial \(\d+\)$/ }).click()

test('guarda, persiste al recargar, busca, abre y elimina', async ({ page }) => {
  await page.goto('./')
  await completeWizard(page)
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('button', { name: 'Guardado' })).toBeDisabled()

  await page.reload()
  await openHistory(page)
  const panel = page.getByRole('region', { name: /Cotizaciones guardadas/ })
  await expect(panel.getByRole('listitem')).toHaveCount(1)
  await expect(panel).toContainText('SaaS / Web App')
  await expect(panel).toContainText('$12,029')

  await panel.getByRole('searchbox').fill('consultoria')
  await expect(panel).toContainText('Ninguna cotización coincide')
  await panel.getByRole('searchbox').fill('saas usd')
  await expect(panel.getByRole('listitem')).toHaveCount(1)

  await panel.getByRole('button', { name: /SaaS \/ Web App/ }).first().click()
  await expect(page.getByRole('heading', { name: 'Precio sugerido' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Guardado' })).toBeVisible()

  await openHistory(page)
  await page.getByRole('button', { name: 'Eliminar SaaS / Web App' }).click()
  await expect(page.getByRole('region', { name: /Cotizaciones guardadas/ }).getByRole('listitem')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'cerrar historial' })).toBeVisible()
})

test('duplicar abre una cotización nueva editable', async ({ page }) => {
  await page.goto('./')
  await completeWizard(page)
  await page.getByRole('button', { name: 'Guardar' }).click()
  await openHistory(page)
  await page.getByRole('button', { name: 'Duplicar SaaS / Web App como nueva cotización' }).click()
  await expect(page.getByRole('heading', { name: 'Horas estimadas' })).toBeVisible()
  await page.getByRole('button', { name: '160h' }).click()
  await nextStep(page)
  await nextStep(page)
  await page.getByRole('button', { name: 'Guardar' }).click()
  await expect(page.getByRole('button', { name: 'historial (2)' })).toBeVisible()
})

test('guarda hasta 20 cotizaciones', async ({ page }) => {
  test.setTimeout(120_000)
  await page.goto('./')
  await completeWizard(page, { hours: '1' })
  for (let i = 0; i < 22; i++) {
    await page.getByRole('button', { name: 'Atrás' }).locator('visible=true').click()
    await page.getByRole('button', { name: 'Atrás' }).locator('visible=true').click()
    await page.getByRole('button', { name: 'Sumar 10 horas' }).click()
    await nextStep(page)
    await nextStep(page)
    await page.getByRole('button', { name: 'Guardar' }).click()
  }
  await expect(page.getByRole('button', { name: 'historial (20)' })).toBeVisible()
})

test('exporta e importa el historial en JSON', async ({ page, browser }) => {
  await page.goto('./')
  await completeWizard(page)
  await page.getByRole('button', { name: 'Guardar' }).click()
  await openHistory(page)

  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exportar JSON' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/^valuepricer-\d{4}-\d{2}-\d{2}\.json$/)
  const file = await download.path()
  const data = JSON.parse(readFileSync(file, 'utf8'))
  expect(data).toMatchObject({ format: 'feecraft-history', version: 4 })
  expect(data.quotes).toHaveLength(1)

  // Otro navegador, sin historial, importa el archivo.
  const other = await browser.newPage({ locale: 'es-PE' })
  await other.goto('./')
  await other.getByRole('button', { name: 'historial (0)' }).click()
  await other.locator('input[type=file]').setInputFiles(file)
  await expect(other.getByRole('status').filter({ hasText: 'Importadas: 1' })).toBeVisible()
  await expect(other.getByRole('region', { name: /Cotizaciones guardadas/ })).toContainText('$12,029')
  await other.close()

  // Importar lo mismo otra vez no duplica.
  await page.locator('input[type=file]').setInputFiles(file)
  await expect(page.getByRole('status').filter({ hasText: 'Importadas: 0 · repetidas: 1' })).toBeVisible()

  // Un archivo inválido muestra error.
  await page.locator('input[type=file]').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') })
  await expect(page.getByText('El archivo no es un historial de ValuePricer válido.')).toBeVisible()
})

test('migra el historial de la versión anterior (v1) sin perder datos', async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('feecraft_history')) return
    localStorage.setItem(
      'feecraft_history',
      JSON.stringify([
        {
          id: '1712345678901',
          date: '4/12/2026',
          projectName: 'Landing Page',
          suggestedPrice: 3007,
          state: {
            projectType: { id: 'landing', name: 'Landing Page', description: 'x', baseHourlyRate: 35 },
            estimatedHours: 40,
            riskBuffer: 20,
            valueLevers: { businessImpact: 3, urgency: 2, exclusivity: 3, strategicValue: 3 },
          },
        },
      ]),
    )
  })
  await page.goto('./')
  await openHistory(page)
  await page.getByRole('button', { name: /Landing Page/ }).first().click()
  await expect(page.locator('output').first()).toContainText('$3,007')
  // La migración agrega los entregables por defecto de su tipo de proyecto.
  await expect(page.getByRole('textbox', { name: 'Recomendado: entregable 2' })).toHaveValue('Copy orientado a conversión')
})
