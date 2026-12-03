import { ShieldCheck } from 'lucide-react'
import { lazy } from 'react'
import type { AppManifest } from '@/client/registry/types'

export const security: AppManifest = {
  id: 'security',
  titleKey: 'apps.security.title',
  descriptionKey: 'apps.security.description',
  icon: ShieldCheck,
  category: 'system',
  capabilities: ['local'],
  editions: ['full'],
  requires: { backend: true },
  defaultSize: { w: 620, h: 560 },
  minSize: { w: 360, h: 320 },
  singleton: true,
  keywords: [
    'passkey',
    'login',
    'anmeldung',
    'sicherheit',
    'security',
    'bitwarden',
    'wiederherstellung',
  ],
  Window: lazy(() => import('./SecurityWindow')),
}
