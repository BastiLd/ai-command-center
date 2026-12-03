import { Plane } from 'lucide-react'
import { lazy } from 'react'
import type { AppManifest } from '@/client/registry/types'

export const flights: AppManifest = {
  id: 'flights',
  titleKey: 'apps.flights.title',
  descriptionKey: 'apps.flights.description',
  icon: Plane,
  category: 'hobby',
  capabilities: ['api'],
  editions: ['full'],
  requires: { backend: true },
  accepts: ['coordinates'],
  defaultSize: { w: 900, h: 640 },
  minSize: { w: 400, h: 320 },
  singleton: true,
  keywords: ['flug', 'adsb', 'flight', 'radar', 'flugzeug'],
  Window: lazy(() => import('./FlightsWindow')),
}
