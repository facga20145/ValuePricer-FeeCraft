import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'
import { completeWizard, expect, nextStep, test } from './fixtures'

/** Revisa la página con axe (WCAG 2.1 A/AA) y devuelve las violaciones legibles. */
async function axe(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  return violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)
}

test.afterEach(({ consoleErrors }) => {
  expect(consoleErrors).toEqual([])
})

test('los 4 pasos cumplen WCAG 2.1 AA según axe @mobile', async ({ page }) => {
  await page.goto('./')
  expect(await axe(page), 'paso 1').toEqual([])

  await page.getByRole('radio', { name: /SaaS/ }).click()
  await page.getByLabel('Horas estimadas').fill('80')
  expect(await axe(page), 'paso 2').toEqual([])

  await nextStep(page)
  await page.getByLabel('Valor estimado para el cliente').fill('50000')
  await page.getByRole('switch', { name: 'Ajustar por país' }).check()
  await page.getByRole('combobox', { name: 'País del cliente' }).selectOption('PE')
  expect(await axe(page), 'paso 3').toEqual([])

  await nextStep(page)
  await page.getByRole('switch', { name: 'Incluir en la cotización' }).check()
  expect(await axe(page), 'resultado').toEqual([])

  await page.getByRole('button', { name: 'Guardar' }).click()
  await page.getByRole('button', { name: /^historial/ }).click()
  expect(await axe(page), 'historial').toEqual([])
})

test('resultado en inglés con advertencias cumple WCAG 2.1 AA', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'en', exact: true }).click()
  await page.getByRole('radio', { name: /SaaS/ }).click()
  await page.getByLabel('Estimated hours').fill('80')
  await nextStep(page)
  for (const name of ['Business impact', 'Strategic value', 'Urgency', 'Exclusivity']) {
    await page.getByRole('slider', { name }).focus()
    await page.keyboard.press('Home')
  }
  await nextStep(page)
  await expect(page.getByRole('alert')).toBeVisible()
  expect(await axe(page)).toEqual([])
})

test('el precio se anuncia a lectores de pantalla', async ({ page }) => {
  await page.goto('./')
  await completeWizard(page)
  const price = page.locator('output').first()
  await expect(price).toHaveAttribute('aria-live', 'polite')
  await expect(price).toContainText('Precio sugerido: $12,029')
})
