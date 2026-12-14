import { completeWizard, expect, test } from './fixtures'

test.afterEach(({ consoleErrors }) => {
  expect(consoleErrors).toEqual([])
})

test('cambia a inglés, traduce todo y lo recuerda al recargar', async ({ page }) => {
  await page.goto('./')
  await completeWizard(page)
  await expect(page.locator('html')).toHaveAttribute('lang', 'es')

  await page.getByRole('button', { name: 'en', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByRole('heading', { name: 'Suggested price' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Breakdown' })).toContainText('Value multiplier (×1.79)')
  // Los entregables por defecto se traducen.
  await expect(page.getByRole('textbox', { name: 'Basic: deliverable 1' })).toHaveValue('MVP with the main flow')

  // Ningún texto de la interfaz queda en español.
  const body = await page.locator('main').innerText()
  for (const word of ['Precio', 'Desglose', 'Guardar', 'Impuestos', 'Siguiente', 'Atrás', 'agregar']) {
    expect(body, `"${word}" sin traducir`).not.toContain(word)
  }

  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByRole('heading', { name: 'Project type' })).toBeVisible()
})

test('no traduce los entregables que el usuario ya editó', async ({ page }) => {
  await page.goto('./')
  await completeWizard(page)
  await page.getByRole('textbox', { name: 'Básico: entregable 1' }).fill('Mi entregable')
  await page.getByRole('button', { name: 'en', exact: true }).click()
  await expect(page.getByRole('textbox', { name: 'Basic: deliverable 1' })).toHaveValue('Mi entregable')
})

test.describe('navegador en inglés', () => {
  test.use({ locale: 'en-US' })

  test('la primera visita usa el idioma del navegador', async ({ page }) => {
    await page.goto('./')
    await expect(page.getByRole('heading', { name: 'Project type' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'en', exact: true })).toHaveAttribute('aria-pressed', 'true')
  })
})
