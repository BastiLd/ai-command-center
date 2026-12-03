import { History } from 'lucide-react'
import { lazy } from 'react'
import type { AppManifest } from '@/client/registry/types'

export const history: AppManifest = {
  id: 'history',
  titleKey: 'apps.history.title',
  descriptionKey: 'apps.history.description',
  icon: History,
  category: 'system',
  capabilities: ['local'],
  editions: ['full'],
  requires: { backend: true },
  defaultSize: { w: 760, h: 560 },
  minSize: { w: 360, h: 320 },
  singleton: true,
  keywords: ['verlauf', 'history', 'suche', 'abfragen'],
  Window: lazy(() => import('./HistoryWindow')),
}
