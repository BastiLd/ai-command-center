import type { Plugin } from 'vite'
import { allThemesCss } from '../src/client/theme/css.ts'

const VIRTUAL_ID = 'virtual:acc-themes.css'
const RESOLVED_ID = '\0acc-themes.css'

/** Generates the CSS of all themes from their TypeScript definitions as `virtual:acc-themes.css`. */
export function accThemes(): Plugin {
  return {
    name: 'acc-themes',
    resolveId(id) {
      return id === VIRTUAL_ID ? RESOLVED_ID : undefined
    },
    load(id) {
      if (id !== RESOLVED_ID) return undefined
      return allThemesCss()
    },
  }
}
