import { create } from 'zustand'
import { i18n } from '@/client/i18n'
import { applyTheme, type ThemeId } from '@/client/theme'
import {
  parseSettings,
  SETTINGS_KEY,
  type Locale,
  type MotionLevel,
  type PersistedSettings,
} from './settings-schema'

export interface SettingsState {
  theme: ThemeId
  locale: Locale
  motion: MotionLevel
  /** Not persisted. */
  presentation: boolean
  setTheme(id: ThemeId, origin?: { x: number; y: number }): void
  setLocale(l: Locale): void
  setMotion(m: MotionLevel): void
  setPresentation(on: boolean): void
}

function readInitial(): PersistedSettings {
  let raw: string | null
  try {
    raw = localStorage.getItem(SETTINGS_KEY)
  } catch {
    raw = null
  }
  const reduce =
    typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  const { theme, locale, motion } = parseSettings(raw, reduce)
  return { theme, locale, motion }
}

function persist(s: PersistedSettings) {
  try {
    localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ theme: s.theme, locale: s.locale, motion: s.motion }),
    )
  } catch {
    // storage full or blocked – settings stay in memory
  }
}

export const useSettings = create<SettingsState>()((set, get) => ({
  ...readInitial(),
  presentation: false,
  setTheme(id, origin) {
    applyTheme(id, origin ? { origin } : {})
    set({ theme: id })
    persist(get())
  },
  setLocale(l) {
    document.documentElement.lang = l
    void i18n.changeLanguage(l)
    set({ locale: l })
    persist(get())
  },
  setMotion(m) {
    document.documentElement.dataset.motion = m
    set({ motion: m })
    persist(get())
  },
  setPresentation(on) {
    // presentation mode also mutes notifications (decisions)
    void import('./notify').then((m) => m.useNotify.getState().setMuted(on))
    if (on) document.documentElement.dataset.presentation = 'on'
    else delete document.documentElement.dataset.presentation
    set({ presentation: on })
  },
}))

/** Makes <html> match the store (used once at start-up, after theme-boot.js). */
export function syncDocumentWithSettings(): void {
  const { theme, locale, motion } = useSettings.getState()
  applyTheme(theme)
  document.documentElement.lang = locale
  document.documentElement.dataset.motion = motion
}

/** Keeps pop-out windows (other monitors) in sync with theme / language / motion changes. */
export function watchSettingsFromOtherWindows(): void {
  window.addEventListener('storage', (e) => {
    if (e.key !== SETTINGS_KEY) return
    const { theme, locale, motion } = parseSettings(e.newValue)
    const s = useSettings.getState()
    if (s.theme !== theme) {
      applyTheme(theme)
      useSettings.setState({ theme })
    }
    if (s.locale !== locale) {
      document.documentElement.lang = locale
      void i18n.changeLanguage(locale)
      useSettings.setState({ locale })
    }
    if (s.motion !== motion) {
      document.documentElement.dataset.motion = motion
      useSettings.setState({ motion })
    }
  })
}
