import { DARK_LADDER, LIGHT_LADDER, scale, semanticFrom } from './scale.ts'
import { getTheme } from './registry.ts'
import type { ThemeId } from './types.ts'

/**
 * Theme editor output: precomputed CSS variables layered over the selected base theme.
 * Stored in localStorage so public/theme-boot.js can apply them before the first paint.
 */
export interface CustomTheme {
  enabled: boolean
  base: ThemeId
  accentHue: number
  accentChroma: number
  grayHue: number
  grayChroma: number
  radius: number
  font: 'inter' | 'system' | 'mono'
  grain: number
  vars: Record<string, string>
}

export const CUSTOM_KEY = 'acc.customTheme.v1'

export const DEFAULT_CUSTOM: CustomTheme = {
  enabled: false,
  base: 'graphite',
  accentHue: 262,
  accentChroma: 0.17,
  grayHue: 255,
  grayChroma: 0.012,
  radius: 1,
  font: 'inter',
  grain: 0.02,
  vars: {},
}

const FONTS = {
  inter: "'Inter Variable', 'Inter', ui-sans-serif, system-ui, sans-serif",
  system: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  mono: "'JetBrains Mono Variable', ui-monospace, monospace",
}

export function computeVars(c: Omit<CustomTheme, 'vars' | 'enabled'>): Record<string, string> {
  const base = getTheme(c.base)
  const ladder = base.scheme === 'light' ? LIGHT_LADDER : DARK_LADDER
  const gray = scale(c.grayHue, c.grayChroma * 0.6, c.grayChroma, ladder)
  const accent = scale(c.accentHue, c.accentChroma * 0.25, c.accentChroma, ladder)
  const sem = semanticFrom({ gray, accent, scheme: base.scheme })
  const vars: Record<string, string> = {}
  gray.forEach((v, i) => (vars[`--gray-${i + 1}`] = v))
  accent.forEach((v, i) => (vars[`--accent-${i + 1}`] = v))
  for (const [k, v] of Object.entries(sem)) vars[`--${k}`] = v
  const r = (px: number) => `${Math.round(px * c.radius)}px`
  vars['--r-control'] = r(7)
  vars['--r-window'] = r(12)
  vars['--r-tile'] = r(14)
  vars['--r-panel'] = r(18)
  vars['--font-ui'] = FONTS[c.font]
  vars['--grain'] = String(c.grain)
  return vars
}

export function loadCustom(): CustomTheme {
  try {
    return {
      ...DEFAULT_CUSTOM,
      ...(JSON.parse(localStorage.getItem(CUSTOM_KEY) ?? '{}') as Partial<CustomTheme>),
    }
  } catch {
    return DEFAULT_CUSTOM
  }
}

export function applyCustom(c: CustomTheme) {
  const root = document.documentElement
  for (const k of Object.keys(computeVars(DEFAULT_CUSTOM))) root.style.removeProperty(k)
  if (c.enabled) for (const [k, v] of Object.entries(c.vars)) root.style.setProperty(k, v)
}

export function saveCustom(c: CustomTheme) {
  localStorage.setItem(CUSTOM_KEY, JSON.stringify(c))
  applyCustom(c)
}
