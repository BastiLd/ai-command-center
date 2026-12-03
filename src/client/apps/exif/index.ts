import { Image } from 'lucide-react'
import { lazy } from 'react'
import type { AppManifest } from '@/client/registry/types'

export const exif: AppManifest = {
  id: 'exif',
  titleKey: 'apps.exif.title',
  descriptionKey: 'apps.exif.description',
  icon: Image,
  category: 'geo',
  capabilities: ['local'],
  editions: ['full', 'lite'],
  accepts: ['image', 'file'],
  defaultSize: { w: 760, h: 600 },
  minSize: { w: 380, h: 320 },
  keywords: ['exif', 'metadaten', 'metadata', 'gps', 'foto'],
  Window: lazy(() => import('./ExifWindow')),
}
