import { Bell } from 'lucide-react'
import { lazy } from 'react'
import type { AppManifest } from '@/client/registry/types'

export const alerts: AppManifest = {
  id: 'alerts',
  titleKey: 'apps.alerts.title',
  descriptionKey: 'apps.alerts.description',
  icon: Bell,
  category: 'homelab',
  capabilities: ['local'],
  editions: ['full'],
  requires: { backend: true },
  defaultSize: { w: 820, h: 620 },
  minSize: { w: 360, h: 320 },
  singleton: true,
  keywords: ['alarme', 'alerts', 'push', 'ntfy', 'telegram', 'discord', 'mail'],
  Window: lazy(() => import('./AlertsWindow')),
}
