import { Network } from 'lucide-react'
import { lazy } from 'react'
import type { AppManifest } from '@/client/registry/types'

export const ipIntel: AppManifest = {
  id: 'ip-intel',
  titleKey: 'apps.ip-intel.title',
  descriptionKey: 'apps.ip-intel.description',
  icon: Network,
  category: 'network',
  capabilities: ['api'],
  editions: ['full', 'lite'],
  accepts: ['ipv4', 'ipv6', 'cidr', 'asn'],
  defaultSize: { w: 860, h: 640 },
  minSize: { w: 380, h: 320 },
  keywords: ['ip', 'asn', 'shodan', 'ripe', 'geo', 'abuse', 'reputation'],
  Window: lazy(() => import('./IpIntelWindow')),
}
