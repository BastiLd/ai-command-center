import { Server } from 'lucide-react'
import { lazy } from 'react'
import type { AppManifest } from '@/client/registry/types'

export const homelab: AppManifest = {
  id: 'homelab',
  titleKey: 'apps.homelab.title',
  descriptionKey: 'apps.homelab.description',
  icon: Server,
  category: 'homelab',
  capabilities: ['local'],
  editions: ['full'],
  requires: { backend: true },
  defaultSize: { w: 860, h: 600 },
  minSize: { w: 360, h: 320 },
  singleton: true,
  keywords: ['homelab', 'docker', 'portainer', 'proxmox', 'home assistant', 'fritzbox'],
  Window: lazy(() => import('./HomelabWindow')),
}
