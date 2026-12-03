import { Bug } from 'lucide-react'
import { lazy } from 'react'
import type { AppManifest } from '@/client/registry/types'

export const cve: AppManifest = {
  id: 'cve',
  titleKey: 'apps.cve.title',
  descriptionKey: 'apps.cve.description',
  icon: Bug,
  category: 'threat-intel',
  capabilities: ['api'],
  editions: ['full', 'lite'],
  accepts: ['cve', 'text'],
  defaultSize: { w: 820, h: 620 },
  minSize: { w: 380, h: 320 },
  keywords: ['cve', 'nvd', 'kev', 'schwachstelle', 'vulnerability'],
  Window: lazy(() => import('./CveWindow')),
}
