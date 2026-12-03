export type ThemeId =
  'graphite' | 'midnight-indigo' | 'mono-paper-dark' | 'aurora-glass' | 'terminal' | 'daylight'

export type ThemeBackground = 'none' | 'aurora' | 'grid' | 'scanlines'

export const SEMANTIC_TOKENS = [
  'bg',
  'surface-1',
  'surface-2',
  'surface-3',
  'surface-glass',
  'border-subtle',
  'border-default',
  'border-strong',
  'text-primary',
  'text-secondary',
  'text-tertiary',
  'text-on-accent',
  'accent',
  'accent-hover',
  'accent-subtle',
  'accent-text',
  'focus-ring',
  'success',
  'success-subtle',
  'warning',
  'warning-subtle',
  'danger',
  'danger-subtle',
  'info',
  'info-subtle',
  'elev-window',
  'elev-popover',
  'overlay',
  'selection',
] as const
export type SemanticToken = (typeof SEMANTIC_TOKENS)[number]

export const COMPONENT_TOKENS = [
  'r-control',
  'r-window',
  'r-tile',
  'r-panel',
  'window-titlebar-h',
  'topbar-h',
  'dock-height',
  'dock-blur',
  'shell-gap',
] as const
export type ComponentToken = (typeof COMPONENT_TOKENS)[number]

export interface ThemeDefinition {
  id: ThemeId
  name: { de: string; en: string }
  scheme: 'dark' | 'light'
  /** Hex for <meta name="theme-color"> */
  themeColor: string
  /** CSS font-family stacks */
  fonts: { ui: string; code: string }
  /** exactly 12 OKLCH values each (1 = background-near, 12 = text-near) */
  primitives: { gray: string[]; accent: string[] }
  semantic: Record<SemanticToken, string>
  component?: Partial<Record<ComponentToken, string>>
  /** grain 0..0.06 */
  effects: { background: ThemeBackground; grain: number }
}
