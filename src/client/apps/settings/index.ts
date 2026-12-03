import { Settings2 } from 'lucide-react'
import { lazy } from 'react'
import type { AppManifest } from '@/client/registry/types'

export const settings: AppManifest = {
  id: 'settings',
  titleKey: 'apps.settings.title',
  descriptionKey: 'apps.settings.description',
  icon: Settings2,
  category: 'system',
  capabilities: ['local'],
  editions: ['full', 'lite'],
  defaultSize: { w: 560, h: 520 },
  minSize: { w: 360, h: 320 },
  singleton: true,
  keywords: ['settings', 'einstellungen', 'theme', 'sprache', 'language', 'motion'],
  Window: lazy(() => import('./SettingsWindow')),
}
