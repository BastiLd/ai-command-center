import { FileSearch } from 'lucide-react'
import { lazy } from 'react'
import type { AppManifest } from '@/client/registry/types'

export const fileCheck: AppManifest = {
  id: 'file-check',
  titleKey: 'apps.file-check.title',
  descriptionKey: 'apps.file-check.description',
  icon: FileSearch,
  category: 'threat-intel',
  capabilities: ['local', 'api'],
  editions: ['full', 'lite'],
  accepts: ['md5', 'sha1', 'sha256', 'file'],
  defaultSize: { w: 760, h: 580 },
  minSize: { w: 380, h: 320 },
  keywords: ['datei', 'file', 'malware', 'virustotal', 'bazaar', 'hash'],
  Window: lazy(() => import('./FileCheckWindow')),
}
