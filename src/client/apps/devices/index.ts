import { Laptop } from 'lucide-react'
import { lazy } from 'react'
import type { AppManifest } from '@/client/registry/types'

export const devices: AppManifest = {
  id: 'devices',
  titleKey: 'apps.devices.title',
  descriptionKey: 'apps.devices.description',
  icon: Laptop,
  category: 'devices',
  capabilities: ['local'],
  editions: ['full', 'lite'],
  defaultSize: { w: 820, h: 600 },
  minSize: { w: 360, h: 320 },
  singleton: true,
  keywords: ['geräte', 'devices', 'tailscale', 'eigene', 'wo ist', 'find my'],
  Window: lazy(() => import('./DevicesWindow')),
}
