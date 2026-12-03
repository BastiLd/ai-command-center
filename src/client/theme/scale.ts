import type { SemanticToken } from './types.ts'

/** Lightness ladders (OKLCH L) for 12-step scales. Index 0 = step 1. */
export const DARK_LADDER = [
  0.16, 0.185, 0.21, 0.235, 0.26, 0.295, 0.34, 0.42, 0.55, 0.63, 0.78, 0.95,
] as const
export const LIGHT_LADDER = [
  0.985, 0.97, 0.945, 0.92, 0.895, 0.865, 0.82, 0.74, 0.6, 0.54, 0.42, 0.22,
] as const

const r = (n: number, d = 3) => Number(n.toFixed(d))

/**
 * Builds a 12-step OKLCH scale. Chroma ramps from `c0` (step 1) to `c1` (step 9, the solid
 * accent step) and eases off towards the text-near steps.
 */
export function scale(
  hue: number,
  c0: number,
  c1: number,
  ladder: readonly number[] = DARK_LADDER,
): string[] {
  return ladder.map((l, i) => {
    const t = i <= 8 ? i / 8 : 1 - ((i - 8) / 3) * 0.45
    const c = c0 + (c1 - c0) * t
    return `oklch(${r(l)} ${r(c, 4)} ${r(hue, 1)})`
  })
}

const at = (s: string[], step: number) => {
  const v = s[step - 1]
  if (!v) throw new Error(`scale step ${step} missing`)
  return v
}

export interface SemanticInput {
  gray: string[]
  accent: string[]
  scheme: 'dark' | 'light'
  /** colour used for text on the solid accent */
  onAccent?: string
  overrides?: Partial<Record<SemanticToken, string>>
}

/** Derives the semantic layer from the two primitive scales. Themes may override any token. */
export function semanticFrom({
  gray,
  accent,
  scheme,
  onAccent,
  overrides,
}: SemanticInput): Record<SemanticToken, string> {
  const dark = scheme === 'dark'
  const status = (hue: number) => ({
    solid: dark ? `oklch(0.72 0.12 ${hue})` : `oklch(0.55 0.14 ${hue})`,
    subtle: dark ? `oklch(0.72 0.12 ${hue} / 0.14)` : `oklch(0.55 0.14 ${hue} / 0.12)`,
  })
  const ok = status(150)
  const warn = status(75)
  const bad = status(25)
  const info = status(235)
  const base: Record<SemanticToken, string> = {
    bg: at(gray, 1),
    'surface-1': at(gray, 2),
    'surface-2': at(gray, 3),
    'surface-3': at(gray, 4),
    'surface-glass': `color-mix(in oklch, ${at(gray, 3)} 62%, transparent)`,
    'border-subtle': dark ? 'rgb(255 255 255 / 0.06)' : 'rgb(0 0 0 / 0.07)',
    'border-default': dark ? 'rgb(255 255 255 / 0.1)' : 'rgb(0 0 0 / 0.12)',
    'border-strong': dark ? 'rgb(255 255 255 / 0.18)' : 'rgb(0 0 0 / 0.22)',
    'text-primary': at(gray, 12),
    'text-secondary': at(gray, 11),
    'text-tertiary': at(gray, 9),
    'text-on-accent': onAccent ?? (dark ? 'oklch(0.99 0 0)' : 'oklch(0.99 0 0)'),
    accent: at(accent, 9),
    'accent-hover': at(accent, 10),
    'accent-subtle': `color-mix(in oklch, ${at(accent, 9)} ${dark ? 18 : 12}%, transparent)`,
    'accent-text': at(accent, 11),
    'focus-ring': `color-mix(in oklch, ${at(accent, 9)} 70%, transparent)`,
    success: ok.solid,
    'success-subtle': ok.subtle,
    warning: warn.solid,
    'warning-subtle': warn.subtle,
    danger: bad.solid,
    'danger-subtle': bad.subtle,
    info: info.solid,
    'info-subtle': info.subtle,
    'elev-window': dark
      ? '0 0 0 1px rgb(0 0 0 / 0.35), 0 8px 32px rgb(0 0 0 / 0.4)'
      : '0 0 0 1px rgb(0 0 0 / 0.06), 0 8px 28px rgb(0 0 0 / 0.12)',
    'elev-popover': dark
      ? '0 0 0 1px rgb(0 0 0 / 0.4), 0 12px 40px rgb(0 0 0 / 0.5)'
      : '0 0 0 1px rgb(0 0 0 / 0.08), 0 12px 36px rgb(0 0 0 / 0.16)',
    overlay: dark ? 'rgb(0 0 0 / 0.55)' : 'rgb(20 20 30 / 0.3)',
    selection: `color-mix(in oklch, ${at(accent, 9)} 35%, transparent)`,
  }
  return { ...base, ...overrides }
}
