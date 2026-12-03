import { FONT_CODE, FONT_UI } from '../fonts.ts'
import { scale, semanticFrom } from '../scale.ts'
import type { ThemeDefinition } from '../types.ts'

const gray = scale(255, 0.008, 0.012)
const accent = scale(262, 0.04, 0.17)

export const graphite: ThemeDefinition = {
  id: 'graphite',
  name: { de: 'Graphit', en: 'Graphite' },
  scheme: 'dark',
  themeColor: '#16181d',
  fonts: { ui: FONT_UI, code: FONT_CODE },
  primitives: { gray, accent },
  semantic: semanticFrom({ gray, accent, scheme: 'dark' }),
  effects: { background: 'none', grain: 0.02 },
}
