import { Hash } from 'lucide-react'
import { lazy } from 'react'
import type { AppManifest } from '@/client/registry/types'

export const hash: AppManifest = {
  id: 'hash',
  titleKey: 'apps.hash.title',
  descriptionKey: 'apps.hash.description',
  icon: Hash,
  category: 'utilities',
  capabilities: ['local'],
  editions: ['full', 'lite'],
  accepts: ['text', 'file'],
  defaultSize: { w: 640, h: 480 },
  minSize: { w: 380, h: 320 },
  keywords: ['hash', 'sha', 'sha256', 'checksum', 'prüfsumme'],
  Window: lazy(() => import('./HashWindow')),
}
