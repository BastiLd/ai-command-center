import { FONT_CODE } from '../fonts.ts'
import { scale, semanticFrom } from '../scale.ts'
import type { ThemeDefinition } from '../types.ts'

const gray = scale(
  150,
  0.01,
  0.025,
  [0.13, 0.16, 0.19, 0.22, 0.25, 0.29, 0.34, 0.42, 0.55, 0.63, 0.78, 0.9],
)
const accent = scale(
  145,
  0.05,
  0.19,
  [0.17, 0.21, 0.26, 0.31, 0.37, 0.44, 0.52, 0.62, 0.82, 0.88, 0.86, 0.93],
)

export const terminal: ThemeDefinition = {
  id: 'terminal',
  name: { de: 'Terminal', en: 'Terminal' },
  scheme: 'dark',
  themeColor: '#0b120d',
  fonts: { ui: FONT_CODE, code: FONT_CODE },
  primitives: { gray, accent },
  semantic: semanticFrom({
    gray,
    accent,
    scheme: 'dark',
    onAccent: 'oklch(0.15 0.02 150)',
    overrides: {
      'text-primary': 'oklch(0.9 0.09 145)',
      'text-secondary': 'oklch(0.76 0.07 145)',
      'text-tertiary': 'oklch(0.56 0.05 145)',
      warning: 'oklch(0.8 0.14 75)',
    },
  }),
  component: { 'r-control': '2px', 'r-window': '4px', 'r-tile': '4px', 'r-panel': '6px' },
  effects: { background: 'scanlines', grain: 0.04 },
}
