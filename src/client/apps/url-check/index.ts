import { Link2 } from 'lucide-react'
import { lazy } from 'react'
import type { AppManifest } from '@/client/registry/types'

export const urlCheck: AppManifest = {
  id: 'url-check',
  titleKey: 'apps.url-check.title',
  descriptionKey: 'apps.url-check.description',
  icon: Link2,
  category: 'threat-intel',
  capabilities: ['api'],
  editions: ['full'],
  requires: { backend: true },
  accepts: ['url', 'domain'],
  defaultSize: { w: 880, h: 660 },
  minSize: { w: 400, h: 320 },
  keywords: ['url', 'phishing', 'urlscan', 'urlhaus', 'link', 'sandbox'],
  Window: lazy(() => import('./UrlCheckWindow')),
}
