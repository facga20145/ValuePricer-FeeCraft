import { completeWizard, expect, mockApis, nextStep, plain, priceOutput, test } from './fixtures'

test.afterEach(({ consoleErrors }) => {
  expect(consoleErrors).toEqual([])
})

test('cotiza en soles con el tipo de cambio de la API', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('combobox', { name: 'Moneda de la cotización' }).selectOption('PEN')
  await completeWizard(page)
  expect(plain(await priceOutput(page).textContent())).toContain('S/ 42,102') // 12,029 × 3.5
  await expect(page.getByText(/1 USD = 3\.5 PEN \(tipo de cambio del 14\/12\/2026\)/)).toBeVisible()
})

test('impuestos de Perú: IGV, retención y neto', async ({ page }) => {
  await page.goto('./')
  await completeWizard(page)
  await page.getByRole('switch', { name: 'Incluir en la cotización' }).check()
  const taxes = page.getByRole('region', { name: 'Impuestos' })
  await expect(taxes).toContainText('IGV (18%)')
  await expect(taxes).toContainText('+$2,165')
  await expect(taxes).toContainText('$14,194') // total para el cliente
  await expect(taxes).toContainText('-$962') // retención 8%
  await expect(taxes).toContainText('$11,067') // neto que recibes

  await page.getByLabel('País', { exact: true }).selectOption('CL')
  await expect(taxes).toContainText('Retención boleta de honorarios (15.25%)')
  await expect(taxes).toContainText('IVA (0%)')
})

test('ajuste por país: Perú baja el precio por esfuerzo a ×0.72', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('radio', { name: /SaaS/ }).click()
  await page.getByLabel('Horas estimadas').fill('80')
  await nextStep(page)

  await page.getByRole('switch', { name: 'Ajustar por país' }).check()
  const country = page.getByRole('combobox', { name: 'País del cliente' })
  await expect(country).toBeEnabled()
  await country.selectOption('PE')
  await expect(page.getByText('Precios al 52% de EE. UU. · Banco Mundial 2025')).toBeVisible()
  await expect(priceOutput(page)).toHaveText('$8,661')

  await nextStep(page)
  await expect(page.getByRole('region', { name: 'Desglose' })).toContainText('Ajuste por país (Perú) ×0.72')
  await expect(page.getByRole('region', { name: 'Por qué este precio' })).toContainText('precios al 52% de EE. UU.')
  // El piso de rentabilidad no se ajusta.
  await expect(page.getByRole('region', { name: 'Rango de negociación' })).toContainText('$6,720')
})

test.describe('sin conexión', () => {
  test.use({ page: async ({ page }, use) => use(page) }) // sin los mocks "online" por defecto

  test('usa las tasas y los niveles de precios incluidos en la app', async ({ page }) => {
    await mockApis(page, 'offline')
    await page.goto('./')
    await expect(page.getByRole('status').filter({ hasText: 'Sin conexión' })).toBeAttached()
    await page.getByRole('combobox', { name: 'Moneda de la cotización' }).selectOption('PEN')
    await page.getByRole('radio', { name: /SaaS/ }).click()
    await page.getByLabel('Horas estimadas').fill('80')
    await nextStep(page)
    expect(plain(await priceOutput(page).textContent())).toBe('S/ 41,690') // 12,029 × 3.465758

    await page.getByRole('switch', { name: 'Ajustar por país' }).check()
    await page.getByRole('combobox', { name: 'País del cliente' }).selectOption('PE')
    await expect(page.getByText(/sin conexión, dato guardado/)).toBeVisible()
    expect(plain(await priceOutput(page).textContent())).toBe(`S/ ${Math.round(8661 * 3.465758).toLocaleString('en-US')}`)
  })
})
