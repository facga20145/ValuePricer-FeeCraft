import type { Page } from '@playwright/test'
import { expect, nextStep, test } from './fixtures'

const hasHorizontalScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)

test.afterEach(({ consoleErrors }) => {
  expect(consoleErrors).toEqual([])
})

test('ningún paso desborda en horizontal @mobile', async ({ page }) => {
  await page.goto('./')
  expect(await hasHorizontalScroll(page), 'paso 1').toBe(false)

  await page.getByRole('radio', { name: /SaaS/ }).click()
  await page.getByLabel('Horas estimadas').fill('80')
  expect(await hasHorizontalScroll(page), 'paso 2').toBe(false)

  await nextStep(page)
  await page.getByRole('switch', { name: 'Ajustar por país' }).check()
  await page.getByRole('combobox', { name: 'País del cliente' }).selectOption('PE')
  expect(await hasHorizontalScroll(page), 'paso 3').toBe(false)

  await nextStep(page)
  await page.getByRole('combobox', { name: 'Moneda de la cotización' }).selectOption('COP')
  await page.getByRole('switch', { name: 'Incluir en la cotización' }).check()
  await page.getByRole('button', { name: 'Vista previa del PDF' }).click()
  expect(await hasHorizontalScroll(page), 'resultado en COP').toBe(false)

  await page.getByRole('button', { name: 'Guardar' }).click()
  await page.getByRole('button', { name: /^historial/ }).click()
  expect(await hasHorizontalScroll(page), 'historial').toBe(false)
})

test('la barra fija de navegación no tapa los botones finales @mobile', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('radio', { name: /SaaS/ }).click()
  await page.getByLabel('Horas estimadas').fill('80')
  await nextStep(page)
  await nextStep(page)
  const copy = page.getByRole('button', { name: 'Copiar propuesta' })
  await copy.scrollIntoViewIfNeeded()
  // Se puede hacer clic (Playwright falla si otro elemento lo tapa).
  await copy.click({ trial: true })
})
