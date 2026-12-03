import { KeyRound } from 'lucide-react'
import { lazy } from 'react'
import type { AppManifest } from '@/client/registry/types'

export const pwned: AppManifest = {
  id: 'pwned',
  titleKey: 'apps.pwned.title',
  descriptionKey: 'apps.pwned.description',
  icon: KeyRound,
  category: 'identity',
  capabilities: ['local', 'api'],
  editions: ['full', 'lite'],
  accepts: ['email', 'text'],
  defaultSize: { w: 640, h: 560 },
  minSize: { w: 360, h: 320 },
  singleton: true,
  keywords: ['passwort', 'password', 'leak', 'breach', 'hibp', 'pwned'],
  Window: lazy(() => import('./PwnedWindow')),
}
