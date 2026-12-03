import { Wrench } from 'lucide-react'
import { lazy } from 'react'
import type { AppManifest } from '@/client/registry/types'

export const toolbox: AppManifest = {
  id: 'toolbox',
  titleKey: 'apps.toolbox.title',
  descriptionKey: 'apps.toolbox.description',
  icon: Wrench,
  category: 'utilities',
  capabilities: ['local'],
  editions: ['full', 'lite'],
  accepts: ['text'],
  defaultSize: { w: 760, h: 600 },
  minSize: { w: 380, h: 320 },
  singleton: true,
  keywords: [
    'base64',
    'hex',
    'jwt',
    'subnet',
    'cidr',
    'qr',
    'url encode',
    'timestamp',
    'cyberchef',
  ],
  Window: lazy(() => import('./ToolboxWindow')),
}
