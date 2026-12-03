import { ScrollText } from 'lucide-react'
import { lazy } from 'react'
import type { AppManifest } from '@/client/registry/types'

export const audit: AppManifest = {
  id: 'audit',
  titleKey: 'apps.audit.title',
  descriptionKey: 'apps.audit.description',
  icon: ScrollText,
  category: 'system',
  capabilities: ['local'],
  editions: ['full'],
  requires: { backend: true },
  defaultSize: { w: 820, h: 560 },
  minSize: { w: 360, h: 320 },
  singleton: true,
  keywords: ['protokoll', 'audit', 'log', 'hash', 'kette'],
  Window: lazy(() => import('./AuditWindow')),
}
