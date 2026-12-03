import { FONT_CODE, FONT_UI } from '../fonts.ts'
import { LIGHT_LADDER, scale, semanticFrom } from '../scale.ts'
import type { ThemeDefinition } from '../types.ts'

const gray = scale(255, 0.004, 0.012, LIGHT_LADDER)
const accent = scale(
  262,
  0.02,
  0.19,
  [0.98, 0.96, 0.93, 0.89, 0.85, 0.8, 0.73, 0.64, 0.53, 0.47, 0.45, 0.28],
)

export const daylight: ThemeDefinition = {
  id: 'daylight',
  name: { de: 'Tageslicht', en: 'Daylight' },
  scheme: 'light',
  themeColor: '#f9fafb',
  fonts: { ui: FONT_UI, code: FONT_CODE },
  primitives: { gray, accent },
  semantic: semanticFrom({
    gray,
    accent,
    scheme: 'light',
    overrides: {
      bg: 'oklch(0.955 0.004 255)',
      'surface-1': 'oklch(0.995 0.002 255)',
      'surface-2': 'oklch(0.975 0.004 255)',
      'surface-3': 'oklch(1 0 0)',
      'surface-glass': 'color-mix(in oklch, oklch(0.99 0.002 255) 70%, transparent)',
    },
  }),
  effects: { background: 'none', grain: 0 },
}
