import { auroraGlass } from './themes/aurora-glass.ts'
import { daylight } from './themes/daylight.ts'
import { graphite } from './themes/graphite.ts'
import { midnightIndigo } from './themes/midnight-indigo.ts'
import { monoPaperDark } from './themes/mono-paper-dark.ts'
import { terminal } from './themes/terminal.ts'
import type { ThemeDefinition, ThemeId } from './types.ts'

export const THEMES: readonly ThemeDefinition[] = [
  graphite,
  midnightIndigo,
  monoPaperDark,
  auroraGlass,
  terminal,
  daylight,
]

export const THEME_IDS: readonly ThemeId[] = THEMES.map((t) => t.id)

export const DEFAULT_THEME_ID: ThemeId = 'graphite'

export function isThemeId(x: unknown): x is ThemeId {
  return typeof x === 'string' && (THEME_IDS as readonly string[]).includes(x)
}

export function getTheme(id: ThemeId): ThemeDefinition {
  return THEMES.find((t) => t.id === id) ?? graphite
}
