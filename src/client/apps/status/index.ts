import { Activity } from 'lucide-react'
import { lazy } from 'react'
import type { AppManifest } from '@/client/registry/types'

export const status: AppManifest = {
  id: 'status',
  titleKey: 'apps.status.title',
  descriptionKey: 'apps.status.description',
  icon: Activity,
  category: 'homelab',
  capabilities: ['local'],
  editions: ['full'],
  requires: { backend: true },
  defaultSize: { w: 820, h: 620 },
  minSize: { w: 360, h: 320 },
  singleton: true,
  keywords: ['status', 'internet', 'speedtest', 'statusseiten', 'tls', 'zertifikat'],
  Window: lazy(() => import('./StatusWindow')),
}
