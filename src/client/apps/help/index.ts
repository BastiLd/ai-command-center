import { BookOpen } from 'lucide-react'
import { lazy } from 'react'
import type { AppManifest } from '@/client/registry/types'

export const help: AppManifest = {
  id: 'help',
  titleKey: 'apps.help.title',
  descriptionKey: 'apps.help.description',
  icon: BookOpen,
  category: 'system',
  capabilities: ['local'],
  editions: ['full', 'lite'],
  defaultSize: { w: 820, h: 680 },
  minSize: { w: 360, h: 320 },
  singleton: true,
  keywords: [
    'hilfe',
    'help',
    'handbuch',
    'manual',
    'rechtliches',
    'legal',
    'api key',
    'tailscale',
    'doku',
  ],
  Window: lazy(() => import('./HelpWindow')),
}
