import { expect, test } from '@playwright/test'

test('desktop loads with security headers and no console errors', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(e.message))

  const res = await page.goto('/')
  expect(res?.headers()['content-security-policy']).toContain("script-src 'self'")
  await expect(page.getByTestId('edition-badge')).toHaveText('Vollversion')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'graphite')
  expect(errors).toEqual([])
})

test('theme and language persist across reloads', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('launch-settings').click()
  await page.getByTestId('theme-daylight').click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'daylight')
  await page.getByTestId('toggle-language').click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')

  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'daylight')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByTestId('edition-badge')).toHaveText('Full')
})

test('hash app computes SHA-256 locally', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('launch-hash').click()
  await page.getByRole('textbox').fill('abc')
  await expect(page.getByTestId('hash-SHA-256')).toHaveText(
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  )
})

test('about app reaches the backend', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('launch-about').click()
  await expect(page.getByRole('dialog', { name: 'Über' })).toContainText('erreichbar')
})
