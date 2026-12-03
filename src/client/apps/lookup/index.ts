import { ScanSearch } from 'lucide-react'
import { lazy } from 'react'
import type { AppManifest } from '@/client/registry/types'

export const lookup: AppManifest = {
  id: 'lookup',
  titleKey: 'apps.lookup.title',
  descriptionKey: 'apps.lookup.description',
  icon: ScanSearch,
  category: 'utilities',
  capabilities: ['local', 'api', 'deeplink'],
  editions: ['full', 'lite'],
  accepts: [
    'ipv4',
    'ipv6',
    'cidr',
    'domain',
    'url',
    'email',
    'md5',
    'sha1',
    'sha256',
    'asn',
    'mac',
    'coordinates',
    'cve',
    'username',
    'text',
  ],
  defaultSize: { w: 760, h: 560 },
  minSize: { w: 380, h: 320 },
  keywords: ['lookup', 'suche', 'analyse', 'paste', 'eingabe', 'ioc'],
  Window: lazy(() => import('./LookupWindow')),
}
