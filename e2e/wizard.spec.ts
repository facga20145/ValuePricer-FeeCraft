import { completeWizard, expect, nextStep, plain, priceOutput, test } from './fixtures'

test.afterEach(({ consoleErrors }) => {
  expect(consoleErrors).toEqual([])
})

test('recorre el asistente y calcula el precio exacto', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('button', { name: /^Siguiente$/ }).first()).toBeDisabled()

  await completeWizard(page)

  // SaaS: 80 h × 1.2 = 96 h × $70 = $6,720 · palancas por defecto ×1.79 → $12,029
  await expect(priceOutput(page)).toContainText('$12,029')
  const breakdown = page.getByRole('region', { name: 'Desglose' })
  await expect(breakdown).toContainText('96.0h × $70/h')
  await expect(breakdown).toContainText('$6,720')
  await expect(breakdown).toContainText('Multiplicador de valor (×1.79)')
  await expect(page.getByRole('region', { name: 'Rango de negociación' })).toContainText('$10,225')
  await expect(page.getByRole('region', { name: 'Rango de negociación' })).toContainText('$13,833')

  // Paquetes 0.75 / 1 / 1.5
  for (const [name, price] of [['Básico', '$9,022'], ['Recomendado', '$12,029'], ['Premium', '$18,044']]) {
    await expect(page.getByRole('region', { name })).toContainText(price)
  }
})

test('las palancas y el valor para el cliente mueven el precio en vivo', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('radio', { name: /SaaS/ }).click()
  await page.getByLabel('Horas estimadas').fill('80')
  await nextStep(page)

  const impact = page.getByRole('slider', { name: 'Impacto al negocio' })
  await expect(impact).toHaveAttribute('aria-valuetext', '3 de 5, Equilibrado')
  await impact.focus()
  await page.keyboard.press('End')
  await expect(impact).toHaveAttribute('aria-valuetext', '5 de 5, Máximo')
  await expect(priceOutput(page)).toHaveText('$14,582')

  await page.keyboard.press('Home')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect(priceOutput(page)).toHaveText('$12,029')

  // 15% de $100,000 = $15,000 > precio por esfuerzo → se usa el precio por valor
  await page.getByLabel('Valor estimado para el cliente').fill('100000')
  await expect(page.getByText('Precio por valor: $15,000')).toBeVisible()
  await expect(priceOutput(page)).toHaveText('$15,000')
})

test('avisa cuando el precio queda bajo el piso de rentabilidad', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('radio', { name: /SaaS/ }).click()
  await page.getByLabel('Horas estimadas').fill('80')
  await nextStep(page)
  for (const name of ['Impacto al negocio', 'Valor estratégico', 'Urgencia', 'Exclusividad']) {
    await page.getByRole('slider', { name }).focus()
    await page.keyboard.press('Home')
  }
  await nextStep(page)
  await expect(page.getByRole('alert')).toContainText('$5,376')
  await expect(page.getByRole('alert')).toContainText('$6,720')
})

test('se puede completar solo con teclado', async ({ page }) => {
  await page.goto('./')
  // El primer Tab muestra el enlace para saltar al contenido.
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Ir al contenido' })).toBeFocused()

  const first = page.getByRole('radio').first()
  await first.focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('radio', { name: /SaaS/ })).toBeFocused()
  await page.keyboard.press('Enter')

  // Al avanzar, el foco va al título del paso.
  await expect(page.getByRole('heading', { name: 'Horas estimadas' })).toBeFocused()
  await page.getByLabel('Horas estimadas').focus()
  await page.keyboard.type('40')
  await page.keyboard.press('Enter')
  await page.getByRole('button', { name: '+20%' }).focus()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter') // +30%
  await expect(page.getByRole('button', { name: '+30%' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('Total con buffer:')).toContainText('52.0h')

  await nextStep(page)
  await expect(page.getByRole('heading', { name: 'Valor entregado' })).toBeFocused()
})

test('el paso de horas valida y acota la entrada', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('radio', { name: /Landing/ }).click()
  const hours = page.getByLabel('Horas estimadas')
  await hours.fill('abc')
  await expect(hours).toHaveValue('')
  await hours.fill('99999')
  await hours.press('Enter')
  await expect(hours).toHaveValue('2000')
  await expect(page.getByRole('button', { name: 'Sumar 10 horas' })).toBeDisabled()
  await page.getByRole('button', { name: 'Restar 10 horas' }).click()
  await expect(hours).toHaveValue('1990')
  await page.getByRole('button', { name: '40h' }).click()
  await expect(hours).toHaveValue('40')
})

test('"Nueva cotización" vuelve al inicio y conserva moneda', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('combobox', { name: 'Moneda de la cotización' }).selectOption('PEN')
  await completeWizard(page)
  await page.getByRole('button', { name: 'Nueva cotización' }).locator('visible=true').click()
  await expect(page.getByRole('heading', { name: 'Tipo de proyecto' })).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Moneda de la cotización' })).toHaveValue('PEN')
  expect(plain(await page.getByRole('radio', { name: /SaaS/ }).textContent())).toContain('S/ 245/h')
})
