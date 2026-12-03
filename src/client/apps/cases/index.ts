import { FolderKanban } from 'lucide-react'
import { lazy } from 'react'
import type { AppManifest } from '@/client/registry/types'

export const cases: AppManifest = {
  id: 'cases',
  titleKey: 'apps.cases.title',
  descriptionKey: 'apps.cases.description',
  icon: FolderKanban,
  category: 'system',
  capabilities: ['local'],
  editions: ['full'],
  requires: { backend: true },
  accepts: ['text', 'ipv4', 'domain', 'url', 'email', 'sha256'],
  defaultSize: { w: 880, h: 640 },
  minSize: { w: 360, h: 320 },
  singleton: true,
  keywords: ['fall', 'fallakte', 'case', 'bericht', 'report', 'notiz'],
  Window: lazy(() => import('./CasesWindow')),
}
