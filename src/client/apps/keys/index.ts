import { KeySquare } from 'lucide-react'
import { lazy } from 'react'
import type { AppManifest } from '@/client/registry/types'

export const keys: AppManifest = {
  id: 'keys',
  titleKey: 'apps.keys.title',
  descriptionKey: 'apps.keys.description',
  icon: KeySquare,
  category: 'system',
  capabilities: ['local'],
  editions: ['full'],
  requires: { backend: true },
  defaultSize: { w: 680, h: 600 },
  minSize: { w: 380, h: 320 },
  singleton: true,
  keywords: ['api key', 'schlüssel', 'schlüsselbund', 'keys', 'vault'],
  Window: lazy(() => import('./KeysWindow')),
}
