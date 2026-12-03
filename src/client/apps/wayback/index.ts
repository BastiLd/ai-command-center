import { History } from 'lucide-react'
import { lazy } from 'react'
import type { AppManifest } from '@/client/registry/types'

export const wayback: AppManifest = {
  id: 'wayback',
  titleKey: 'apps.wayback.title',
  descriptionKey: 'apps.wayback.description',
  icon: History,
  category: 'geo',
  capabilities: ['api', 'deeplink'],
  editions: ['full', 'lite'],
  accepts: ['url', 'domain'],
  defaultSize: { w: 760, h: 560 },
  minSize: { w: 380, h: 320 },
  keywords: ['archive', 'wayback', 'archiv', 'snapshot'],
  Window: lazy(() => import('./WaybackWindow')),
}
