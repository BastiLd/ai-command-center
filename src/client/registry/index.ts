import { about } from '@/client/apps/about'
import { aiChat } from '@/client/apps/ai-chat'
import { hash } from '@/client/apps/hash'
import { layouts } from '@/client/apps/layouts'
import { settings } from '@/client/apps/settings'
import { lookup } from '@/client/apps/lookup'
import { ipIntel } from '@/client/apps/ip-intel'
import { dns } from '@/client/apps/dns'
import { certs } from '@/client/apps/certs'
import { wayback } from '@/client/apps/wayback'
import { urlCheck } from '@/client/apps/url-check'
import { fileCheck } from '@/client/apps/file-check'
import { pwned } from '@/client/apps/pwned'
import { cve } from '@/client/apps/cve'
import { exif } from '@/client/apps/exif'
import { toolbox } from '@/client/apps/toolbox'
import { launcher } from '@/client/apps/launcher'
import { netTools } from '@/client/apps/net-tools'
import { flights } from '@/client/apps/flights'
import { geo } from '@/client/apps/geo'
import { keys } from '@/client/apps/keys'
import type { AppManifest, Edition } from './types'

export type * from './types'

export const APPS: readonly AppManifest[] = [
  lookup,
  aiChat,
  ipIntel,
  dns,
  certs,
  wayback,
  urlCheck,
  fileCheck,
  pwned,
  cve,
  exif,
  toolbox,
  hash,
  launcher,
  netTools,
  flights,
  geo,
  keys,
  layouts,
  settings,
  about,
]

export function getApp(id: string): AppManifest | undefined {
  return APPS.find((a) => a.id === id)
}

export function appsForEdition(edition: Edition): AppManifest[] {
  return APPS.filter((a) => a.editions.includes(edition))
}
