import { DatabaseBackup } from 'lucide-react'
import { lazy } from 'react'
import type { AppManifest } from '@/client/registry/types'

export const backups: AppManifest = {
  id: 'backups',
  titleKey: 'apps.backups.title',
  descriptionKey: 'apps.backups.description',
  icon: DatabaseBackup,
  category: 'system',
  capabilities: ['local'],
  editions: ['full'],
  requires: { backend: true },
  defaultSize: { w: 720, h: 620 },
  minSize: { w: 360, h: 320 },
  singleton: true,
  keywords: ['backup', 'sicherung', 'export', 'löschfristen', 'retention'],
  Window: lazy(() => import('./BackupsWindow')),
}
