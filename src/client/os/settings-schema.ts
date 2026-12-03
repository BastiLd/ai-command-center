import { DEFAULT_THEME_ID, isThemeId, type ThemeId } from '@/client/theme'

export const SETTINGS_KEY = 'acc.settings.v1'

export type Locale = 'de' | 'en'
export type MotionLevel = 'off' | 'subtle' | 'full'

export const LOCALES: readonly Locale[] = ['de', 'en']
export const MOTION_LEVELS: readonly MotionLevel[] = ['off', 'subtle', 'full']

export interface PersistedSettings {
  theme: ThemeId
  locale: Locale
  motion: MotionLevel
}

export const DEFAULT_SETTINGS: PersistedSettings = {
  theme: DEFAULT_THEME_ID,
  locale: 'de',
  motion: 'subtle',
}

/** Same rules as public/theme-boot.js: invalid or missing values fall back to the defaults. */
export function parseSettings(
  raw: string | null,
  prefersReducedMotion = false,
): PersistedSettings & { motionSaved: boolean } {
  let saved: Record<string, unknown> | null = null
  if (raw) {
    try {
      const parsed: unknown = JSON.parse(raw)
      if (parsed && typeof parsed === 'object') saved = parsed as Record<string, unknown>
    } catch {
      saved = null
    }
  }
  const theme = isThemeId(saved?.theme) ? saved.theme : DEFAULT_SETTINGS.theme
  const locale = LOCALES.includes(saved?.locale as Locale)
    ? (saved?.locale as Locale)
    : DEFAULT_SETTINGS.locale
  const motionSaved = MOTION_LEVELS.includes(saved?.motion as MotionLevel)
  const motion = motionSaved
    ? (saved?.motion as MotionLevel)
    : prefersReducedMotion
      ? 'off'
      : DEFAULT_SETTINGS.motion
  return { theme, locale, motion, motionSaved }
}
