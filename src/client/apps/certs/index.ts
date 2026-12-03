import { ShieldCheck } from 'lucide-react'
import { lazy } from 'react'
import type { AppManifest } from '@/client/registry/types'

export const certs: AppManifest = {
  id: 'certs',
  titleKey: 'apps.certs.title',
  descriptionKey: 'apps.certs.description',
  icon: ShieldCheck,
  category: 'network',
  capabilities: ['api'],
  editions: ['full'],
  requires: { backend: true },
  accepts: ['domain'],
  defaultSize: { w: 760, h: 560 },
  minSize: { w: 380, h: 320 },
  keywords: ['crt.sh', 'zertifikat', 'certificate', 'subdomain', 'ct'],
  Window: lazy(() => import('./CertsWindow')),
}
