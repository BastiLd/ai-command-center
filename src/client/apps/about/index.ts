import { Info } from 'lucide-react'
import { lazy } from 'react'
import type { AppManifest } from '@/client/registry/types'

export const about: AppManifest = {
  id: 'about',
  titleKey: 'apps.about.title',
  descriptionKey: 'apps.about.description',
  icon: Info,
  category: 'system',
  capabilities: ['local', 'api'],
  editions: ['full', 'lite'],
  defaultSize: { w: 440, h: 360 },
  singleton: true,
  keywords: ['about', 'über', 'version', 'status', 'server'],
  Window: lazy(() => import('./AboutWindow')),
}
