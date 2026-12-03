import { FONT_CODE, FONT_UI } from '../fonts.ts'
import { scale, semanticFrom } from '../scale.ts'
import type { ThemeDefinition } from '../types.ts'

const gray = scale(
  275,
  0.02,
  0.025,
  [0.145, 0.17, 0.195, 0.22, 0.245, 0.28, 0.33, 0.41, 0.54, 0.62, 0.77, 0.94],
)
const accent = scale(285, 0.06, 0.19)

export const midnightIndigo: ThemeDefinition = {
  id: 'midnight-indigo',
  name: { de: 'Mitternacht Indigo', en: 'Midnight Indigo' },
  scheme: 'dark',
  themeColor: '#121225',
  fonts: { ui: FONT_UI, code: FONT_CODE },
  primitives: { gray, accent },
  semantic: semanticFrom({
    gray,
    accent,
    scheme: 'dark',
    overrides: {
      'elev-window':
        '0 0 0 1px rgb(0 0 0 / 0.4), 0 8px 32px rgb(0 0 0 / 0.45), 0 0 48px -24px oklch(0.6 0.19 285 / 0.5)',
    },
  }),
  effects: { background: 'grid', grain: 0.02 },
}
