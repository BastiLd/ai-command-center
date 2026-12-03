import { Globe } from 'lucide-react'
import { lazy } from 'react'
import type { AppManifest } from '@/client/registry/types'

export const dns: AppManifest = {
  id: 'dns',
  titleKey: 'apps.dns.title',
  descriptionKey: 'apps.dns.description',
  icon: Globe,
  category: 'network',
  capabilities: ['api'],
  editions: ['full', 'lite'],
  accepts: ['domain', 'url', 'email'],
  defaultSize: { w: 820, h: 620 },
  minSize: { w: 380, h: 320 },
  keywords: ['dns', 'mx', 'spf', 'dmarc', 'whois', 'rdap', 'mail'],
  Window: lazy(() => import('./DnsWindow')),
}
