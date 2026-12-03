import { THEMES } from './registry.ts'
import type { ThemeDefinition } from './types.ts'

/** Serialises one theme into a `[data-theme="<id>"] { … }` block (token layers 1–3). */
export function themeToCss(theme: ThemeDefinition): string {
  const lines: string[] = []
  theme.primitives.gray.forEach((v, i) => lines.push(`--gray-${i + 1}: ${v};`))
  theme.primitives.accent.forEach((v, i) => lines.push(`--accent-${i + 1}: ${v};`))
  lines.push(`--font-ui: ${theme.fonts.ui};`, `--font-code: ${theme.fonts.code};`)
  for (const [k, v] of Object.entries(theme.semantic)) lines.push(`--${k}: ${v};`)
  for (const [k, v] of Object.entries(theme.component ?? {})) lines.push(`--${k}: ${v};`)
  lines.push(`--grain: ${theme.effects.grain};`, `color-scheme: ${theme.scheme};`)
  return `[data-theme="${theme.id}"] {\n  ${lines.join('\n  ')}\n}\n`
}

export function allThemesCss(themes: readonly ThemeDefinition[] = THEMES): string {
  return themes.map(themeToCss).join('\n')
}
