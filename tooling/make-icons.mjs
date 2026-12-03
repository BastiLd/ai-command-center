// Renders the PWA icons (PNG) from SVG with a headless browser. Run: node tooling/make-icons.mjs
// Uses an installed Chrome (PW_CHANNEL, default "chrome") so no browser download is needed.
import { writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const glyph = (s) => `
  <rect x="${12 * s}" y="${14 * s}" width="${40 * s}" height="${28 * s}" rx="${5 * s}" fill="none" stroke="#6e8cff" stroke-width="${4 * s}"/>
  <path d="M${20 * s} ${50 * s}h${24 * s}" stroke="#6e8cff" stroke-width="${4 * s}" stroke-linecap="round"/>
  <path d="M${21 * s} ${24 * s}l${7 * s} ${5 * s}-${7 * s} ${5 * s}M${31 * s} ${34 * s}h${10 * s}" fill="none" stroke="#e6e8ee" stroke-width="${3.5 * s}" stroke-linecap="round" stroke-linejoin="round"/>`

/** any: rounded square; maskable: full bleed with the glyph in the 80 % safe zone */
const svg = (size, maskable) => {
  const s = size / 64
  const inner = maskable
    ? `<g transform="translate(${size * 0.1} ${size * 0.1}) scale(0.8)">${glyph(s)}</g>`
    : glyph(s)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <rect width="${size}" height="${size}" rx="${maskable ? 0 : 14 * s}" fill="#16181d"/>${inner}</svg>`
}

const targets = [
  ['icons/icon-192.png', 192, false],
  ['icons/icon-512.png', 512, false],
  ['icons/maskable-512.png', 512, true],
  ['icons/apple-touch-icon.png', 180, true],
]

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'chrome' })
const page = await browser.newPage()
for (const [file, size, maskable] of targets) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(
    `<html><body style="margin:0;background:transparent">${svg(size, maskable)}</body></html>`,
  )
  writeFileSync(
    `public/${file}`,
    await page.screenshot({
      omitBackground: true,
      clip: { x: 0, y: 0, width: size, height: size },
    }),
  )
  console.log('wrote', file)
}
await browser.close()
