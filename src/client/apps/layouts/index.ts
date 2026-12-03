import { LayoutTemplate } from 'lucide-react'
import { lazy } from 'react'
import type { AppManifest } from '@/client/registry/types'

export const layouts: AppManifest = {
  id: 'layouts',
  titleKey: 'apps.layouts.title',
  descriptionKey: 'apps.layouts.description',
  icon: LayoutTemplate,
  category: 'system',
  capabilities: ['local'],
  editions: ['full', 'lite'],
  defaultSize: { w: 560, h: 520 },
  minSize: { w: 360, h: 300 },
  singleton: true,
  keywords: ['layout', 'vorlage', 'template', 'arbeitsbereich', 'workspace'],
  Window: lazy(() => import('./LayoutsWindow')),
}
