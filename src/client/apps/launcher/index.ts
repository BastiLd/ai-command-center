import { Rocket } from 'lucide-react'
import { lazy } from 'react'
import type { AppManifest } from '@/client/registry/types'

export const launcher: AppManifest = {
  id: 'launcher',
  titleKey: 'apps.launcher.title',
  descriptionKey: 'apps.launcher.description',
  icon: Rocket,
  category: 'utilities',
  capabilities: ['deeplink'],
  editions: ['full', 'lite'],
  accepts: [
    'ipv4',
    'ipv6',
    'domain',
    'url',
    'email',
    'md5',
    'sha1',
    'sha256',
    'username',
    'asn',
    'coordinates',
    'image',
    'text',
  ],
  defaultSize: { w: 860, h: 640 },
  minSize: { w: 400, h: 320 },
  singleton: true,
  keywords: ['links', 'deeplink', 'tools', 'werkzeuge', 'katalog', 'editor'],
  Window: lazy(() => import('./LauncherWindow')),
}
