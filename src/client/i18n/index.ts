import i18next from 'i18next'
import { initReactI18next } from 'react-i18next'
import { parseSettings, SETTINGS_KEY } from '@/client/os/settings-schema'
import de from './locales/de.json'
import en from './locales/en.json'

export const resources = { de: { translation: de }, en: { translation: en } } as const

function initialLocale() {
  try {
    return parseSettings(localStorage.getItem(SETTINGS_KEY)).locale
  } catch {
    return 'de'
  }
}

export const i18n = i18next.createInstance()

void i18n.use(initReactI18next).init({
  resources,
  lng: initialLocale(),
  fallbackLng: 'de',
  supportedLngs: ['de', 'en'],
  interpolation: { escapeValue: false }, // React escapes already
  returnNull: false,
  initAsync: false,
})
