import { Radar } from 'lucide-react'
import { lazy } from 'react'
import type { AppManifest } from '@/client/registry/types'

export const netTools: AppManifest = {
  id: 'net-tools',
  titleKey: 'apps.net-tools.title',
  descriptionKey: 'apps.net-tools.description',
  icon: Radar,
  category: 'homelab',
  capabilities: ['local'],
  editions: ['full'],
  requires: { backend: true },
  accepts: ['ipv4', 'ipv6', 'domain', 'mac'],
  defaultSize: { w: 760, h: 600 },
  minSize: { w: 380, h: 320 },
  singleton: true,
  keywords: ['ping', 'port', 'wol', 'wake on lan', 'nmap', 'netz'],
  Window: lazy(() => import('./NetToolsWindow')),
}
