import { FONT_CODE, FONT_UI } from '../fonts.ts'
import { scale, semanticFrom } from '../scale.ts'
import type { ThemeDefinition } from '../types.ts'

const gray = scale(
  250,
  0.018,
  0.02,
  [0.15, 0.18, 0.21, 0.24, 0.27, 0.3, 0.35, 0.43, 0.56, 0.64, 0.8, 0.96],
)
const accent = scale(195, 0.05, 0.14)

export const auroraGlass: ThemeDefinition = {
  id: 'aurora-glass',
  name: { de: 'Aurora Glas', en: 'Aurora Glass' },
  scheme: 'dark',
  themeColor: '#121a24',
  fonts: { ui: FONT_UI, code: FONT_CODE },
  primitives: { gray, accent },
  semantic: semanticFrom({
    gray,
    accent,
    scheme: 'dark',
    onAccent: 'oklch(0.18 0.02 250)',
    overrides: {
      'surface-1': 'color-mix(in oklch, oklch(0.18 0.02 250) 82%, transparent)',
      'surface-glass': 'color-mix(in oklch, oklch(0.21 0.02 250) 50%, transparent)',
    },
  }),
  component: { 'r-window': '14px', 'r-tile': '16px', 'r-panel': '22px', 'dock-blur': '32px' },
  effects: { background: 'aurora', grain: 0.03 },
}
