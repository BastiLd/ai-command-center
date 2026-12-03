import { FolderOpen } from 'lucide-react'
import { lazy } from 'react'
import type { AppManifest } from '@/client/registry/types'

export const files: AppManifest = {
  id: 'files',
  titleKey: 'apps.files.title',
  descriptionKey: 'apps.files.description',
  icon: FolderOpen,
  category: 'system',
  capabilities: ['local'],
  editions: ['full', 'lite'],
  accepts: ['file', 'image', 'text'],
  defaultSize: { w: 820, h: 580 },
  minSize: { w: 360, h: 320 },
  singleton: true,
  keywords: ['dateien', 'files', 'ordner', 'notizen'],
  Window: lazy(() => import('./FilesWindow')),
}
