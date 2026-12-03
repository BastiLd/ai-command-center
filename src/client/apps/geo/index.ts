import { Sun } from 'lucide-react'
import { lazy } from 'react'
import type { AppManifest } from '@/client/registry/types'

export const geo: AppManifest = {
  id: 'geo',
  titleKey: 'apps.geo.title',
  descriptionKey: 'apps.geo.description',
  icon: Sun,
  category: 'geo',
  capabilities: ['local'],
  editions: ['full', 'lite'],
  accepts: ['coordinates'],
  defaultSize: { w: 760, h: 620 },
  minSize: { w: 380, h: 320 },
  singleton: true,
  keywords: ['sonne', 'sun', 'schatten', 'geolokation', 'geolocation', 'suncalc'],
  Window: lazy(() => import('./GeoWindow')),
}
