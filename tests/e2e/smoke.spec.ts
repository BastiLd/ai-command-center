import { expect, test, type Page } from '@playwright/test'

async function openApp(page: Page, query: string) {
  await page.getByTestId('open-palette').click()
  await page.getByTestId('palette-input').fill(query)
  await page.keyboard.press('Enter')
}

test('desktop loads with security headers and no console errors', async ({ page }) => {
  const errors: string[] = []
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  page.on('pageerror', (e) => errors.push(e.message))

  const res = await page.goto('/')
  expect(res?.headers()['content-security-policy']).toContain("script-src 'self'")
  await expect(page.getByTestId('edition-badge')).toHaveText('Vollversion')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'graphite')
  await expect(page.getByTestId('dock-settings')).toBeVisible()
  expect(errors).toEqual([])
})

test('theme and language persist across reloads', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('dock-settings').click()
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
  await openApp(page, 'hash')
  await page.getByRole('textbox', { name: 'Text' }).fill('abc')
  await expect(page.getByTestId('hash-SHA-256')).toHaveText(
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  )
})

test('windows drag, snap to the left edge and survive a reload', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  await openApp(page, 'über')
  const win = page.locator('[data-window="about"]')
  await expect(win).toBeVisible()
  const title = win.locator('header')
  const box = (await title.boundingBox())!
  await page.mouse.move(box.x + 60, box.y + 10)
  await page.mouse.down()
  await page.mouse.move(400, 300, { steps: 5 })
  await page.mouse.move(2, 400, { steps: 8 })
  await page.mouse.up()
  await expect.poll(async () => (await win.boundingBox())?.x ?? -1).toBeLessThan(20)
  const snapped = (await win.boundingBox())!
  expect(snapped.width).toBeGreaterThan(600)

  await page.waitForTimeout(600) // session is saved debounced
  await page.reload()
  await expect(page.locator('[data-window="about"]')).toBeVisible()
})

test('tiling arranges windows side by side', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  await openApp(page, 'hash')
  await openApp(page, 'layouts')
  await page.getByTestId('toggle-tiling').click()
  const rects = async () => ({
    a: (await page.locator('[data-window="hash"]').boundingBox())!,
    b: (await page.locator('[data-window="layouts"]').boundingBox())!,
  })
  // windows animate into their tiles
  await expect
    .poll(async () => {
      const { a, b } = await rects()
      return Math.abs(a.y - b.y) < 2 && a.x + a.width <= b.x
    })
    .toBe(true)
})

test('about app reaches the backend', async ({ page }) => {
  await page.goto('/')
  await openApp(page, 'über')
  await expect(page.getByRole('dialog', { name: 'Über' })).toContainText('erreichbar')
})

test('palette detects a pasted IP and opens the lookup app', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('open-palette').click()
  await page.getByTestId('palette-input').fill('hxxps://evil[.]example')
  await expect(page.getByTestId('cmd-input.lookup')).toBeVisible()
  await page.keyboard.press('Enter')
  const item = page.getByTestId('lookup-item')
  await expect(item).toContainText('URL')
  await expect(item).toContainText('hxxps://evil[.]example')
  await expect(page.getByTestId('lookup-open-url-check')).toBeVisible()
})

test('key vault stores keys without returning them', async ({ page, request }) => {
  await page.goto('/')
  await page.getByTestId('open-palette').click()
  await page.getByTestId('palette-input').fill('schlüsselbund')
  await page.keyboard.press('Enter')
  const row = page.getByTestId('key-virustotal')
  await row.getByRole('button', { name: 'Hinzufügen' }).click()
  await row.getByLabel('VirusTotal').fill('test-key-abcdefgh1234')
  await row.getByRole('button', { name: 'Speichern' }).click()
  await expect(row).toContainText('…1234')
  const list = await (await request.get('/api/keys')).text()
  expect(list).not.toContain('abcdefgh')
})

test('switches between the four shells', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  await page.getByTestId('shell-control').click()
  await expect(page.getByTestId('widget-grid')).toBeVisible()
  await expect(page.locator('[data-widget="clock"]')).toBeVisible()
  await page.getByTestId('shell-hybrid').click()
  await expect(page.getByTestId('widget-grid')).toBeVisible()
  await page.getByTestId('shell-chat').click()
  await expect(page.getByTestId('ai-input')).toBeVisible()
  await page.reload()
  await expect(page.getByTestId('ai-input')).toBeVisible()
  await page.getByTestId('shell-desktop').click()
  await expect(page.getByTestId('ai-input')).toHaveCount(0)
})

test('AI chat explains a missing API key', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  await page.getByTestId('shell-chat').click()
  await page.getByTestId('ai-input').fill('Hallo')
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('ai-message').last()).toContainText('Anthropic-API-Schlüssel')
})

test('case files: add an indicator and export Markdown', async ({ page }) => {
  await page.goto('/')
  await openApp(page, 'fallakten')
  await page.getByLabel('Neue Fallakte …').fill('E2E-Fall')
  await page.keyboard.press('Enter')
  await page.getByLabel('Indikator hinzufügen (IP, Domain, Hash …)').fill('evil[.]example')
  await page.keyboard.press('Enter')
  await expect(page.locator('[data-window="cases"]')).toContainText('evil.example')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Markdown' }).click()
  expect((await download).suggestedFilename()).toBe('E2E-Fall.md')
})

test('audit log chain verifies after a key change', async ({ page, request }) => {
  await request.put('/api/keys/shodan', {
    data: { value: 'abcdefghijkl' },
    headers: { 'X-ACC-Request': '1' },
  })
  await page.goto('/')
  await openApp(page, 'protokoll')
  await expect(page.locator('[data-window="audit"]')).toContainText('Kette intakt')
  await expect(page.locator('[data-window="audit"]')).toContainText('key.set')
})

test('theme editor applies a custom accent before first paint', async ({ page }) => {
  await page.goto('/')
  await openApp(page, 'theme-editor')
  await page.getByTestId('theme-apply').click()
  await page.reload()
  const accent = await page.evaluate(() =>
    document.documentElement.style.getPropertyValue('--accent'),
  )
  expect(accent).toContain('oklch')
})

test('presentation mode blurs sensitive values', async ({ page }) => {
  await page.goto('/')
  await page.getByTestId('toggle-presentation').click()
  await expect(page.locator('html')).toHaveAttribute('data-presentation', 'on')
})

test('PWA manifest, service worker and help are served', async ({ page, request }) => {
  const manifest = await (await request.get('/manifest.webmanifest')).json()
  expect(manifest.name).toBe('AI Command Center')
  expect(manifest.icons.some((i: { purpose?: string }) => i.purpose === 'maskable')).toBe(true)
  const sw = await request.get('/sw.js')
  expect(sw.status()).toBe(200)
  expect(sw.headers()['cache-control']).toBe('no-cache')
  await page.goto('/')
  await openApp(page, 'hilfe')
  await expect(page.locator('[data-window="help"]')).toContainText('Die vier Oberflächen')
})

test('auth status: local and open before the first passkey', async ({ request }) => {
  const s = await (await request.get('/api/auth/status')).json()
  expect(s).toMatchObject({ setup: true, local: true, authenticated: true })
})
