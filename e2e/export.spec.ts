import { readFileSync } from 'node:fs'
import { completeWizard, expect, test } from './fixtures'

test.afterEach(({ consoleErrors }) => {
  expect(consoleErrors).toEqual([])
})

test('exporta el PDF con nombre seguro y lo guarda en el historial', async ({ page }) => {
  await page.goto('./')
  await completeWizard(page)
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exportar PDF' }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toBe('cotizacion-saas-web-app.pdf')
  const pdf = readFileSync(await download.path())
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-')
  expect(pdf.length).toBeGreaterThan(5000)
  // Exportar también guarda la cotización.
  await expect(page.getByRole('button', { name: 'Guardado' })).toBeVisible()
})

test('en inglés el PDF se llama quote-…', async ({ page }) => {
  await page.goto('./')
  await completeWizard(page)
  await page.getByRole('button', { name: 'en', exact: true }).click()
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export PDF' }).click()
  expect((await downloadPromise).suggestedFilename()).toBe('quote-saas-web-app.pdf')
})

test('la vista previa del PDF se genera y se actualiza al editar', async ({ page }) => {
  await page.goto('./')
  await completeWizard(page)
  await page.getByRole('button', { name: 'Vista previa del PDF' }).click()
  const frame = page.getByTitle('Vista previa de la cotización SaaS / Web App')
  await expect(frame).toHaveAttribute('src', /^blob:/)
  const first = await frame.getAttribute('src')

  await page.getByRole('textbox', { name: 'Premium: entregable 1' }).fill('Algo nuevo')
  await expect(frame).not.toHaveAttribute('src', first!)

  // El PDF de la vista previa es válido.
  const url = await frame.getAttribute('src')
  const bytes = await page.evaluate(async (u) => {
    const buf = await (await fetch(u!.split('#')[0])).arrayBuffer()
    return new TextDecoder().decode(new Uint8Array(buf).slice(0, 5))
  }, url)
  expect(bytes).toBe('%PDF-')

  await page.getByRole('button', { name: 'Ocultar vista previa' }).click()
  await expect(frame).toHaveCount(0)
})

test('copia la propuesta al portapapeles', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', 'permisos de portapapeles solo en Chromium')
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('./')
  await completeWizard(page)
  await page.getByRole('button', { name: 'Copiar propuesta' }).click()
  await expect(page.getByRole('button', { name: 'Copiado' })).toBeVisible()
  const text = await page.evaluate(() => navigator.clipboard.readText())
  expect(text).toContain('Cotización — SaaS / Web App')
  expect(text).toContain('Precio sugerido: $12,029')
  expect(text).toContain('Básico — $9,022')
})
