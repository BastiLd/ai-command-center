import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { allThemesCss, themeToCss } from './css'
import { COMPONENT_TOKENS, DEFAULT_THEME_ID, SEMANTIC_TOKENS, THEMES, THEME_IDS } from './index'

const bootSource = readFileSync(join(process.cwd(), 'public', 'theme-boot.js'), 'utf8')

describe('themes', () => {
  it('ships the six contract themes with graphite as default', () => {
    expect(THEME_IDS).toEqual([
      'graphite',
      'midnight-indigo',
      'mono-paper-dark',
      'aurora-glass',
      'terminal',
      'daylight',
    ])
    expect(DEFAULT_THEME_ID).toBe('graphite')
  })

  it.each(THEMES.map((t) => [t.id, t] as const))('%s is complete', (_id, theme) => {
    expect(theme.primitives.gray).toHaveLength(12)
    expect(theme.primitives.accent).toHaveLength(12)
    for (const v of [...theme.primitives.gray, ...theme.primitives.accent]) {
      expect(v).toMatch(/^oklch\(/)
    }
    expect(Object.keys(theme.semantic).sort()).toEqual([...SEMANTIC_TOKENS].sort())
    for (const k of Object.keys(theme.component ?? {})) {
      expect(COMPONENT_TOKENS).toContain(k)
    }
    expect(theme.themeColor).toMatch(/^#[0-9a-f]{6}$/i)
    expect(theme.effects.grain).toBeGreaterThanOrEqual(0)
    expect(theme.effects.grain).toBeLessThanOrEqual(0.06)
    expect(theme.name.de && theme.name.en).toBeTruthy()
  })

  it('generates one CSS block per theme', () => {
    const css = allThemesCss()
    for (const id of THEME_IDS) expect(css).toContain(`[data-theme="${id}"]`)
    const graphite = themeToCss(THEMES[0]!)
    expect(graphite).toContain('--gray-12:')
    expect(graphite).toContain('--accent:')
    expect(graphite).toContain('--surface-glass:')
    expect(graphite).toContain('color-scheme: dark;')
  })

  it('theme-boot.js knows every theme with matching color and scheme', () => {
    for (const t of THEMES) {
      const re = new RegExp(`'?${t.id}'?: \\['(#[0-9a-f]{6})', '(dark|light)'\\]`, 'i')
      const m = bootSource.match(re)
      expect(m, `theme-boot.js entry for ${t.id}`).not.toBeNull()
      expect(m![1]!.toLowerCase()).toBe(t.themeColor.toLowerCase())
      expect(m![2]).toBe(t.scheme)
    }
  })
})
