import { FONT_CODE, FONT_UI } from '../fonts.ts'
import { DARK_LADDER, scale, semanticFrom } from '../scale.ts'
import type { ThemeDefinition } from '../types.ts'

const gray = scale(0, 0, 0, [0.1, ...DARK_LADDER.slice(1)])
const accent = scale(0, 0, 0, [0.12, 0.16, 0.2, 0.25, 0.3, 0.36, 0.45, 0.6, 0.97, 0.88, 0.97, 0.99])

export const monoPaperDark: ThemeDefinition = {
  id: 'mono-paper-dark',
  name: { de: 'Mono Papier Dunkel', en: 'Mono Paper Dark' },
  scheme: 'dark',
  themeColor: '#0a0a0a',
  fonts: { ui: FONT_UI, code: FONT_CODE },
  primitives: { gray, accent },
  semantic: semanticFrom({
    gray,
    accent,
    scheme: 'dark',
    onAccent: 'oklch(0.12 0 0)',
    overrides: {
      'accent-subtle': 'rgb(255 255 255 / 0.08)',
      'focus-ring': 'rgb(255 255 255 / 0.55)',
      selection: 'rgb(255 255 255 / 0.22)',
    },
  }),
  component: { 'r-control': '6px', 'r-window': '10px', 'r-tile': '10px', 'r-panel': '14px' },
  effects: { background: 'grid', grain: 0 },
}
