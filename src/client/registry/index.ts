import { about } from '@/client/apps/about'
import { hash } from '@/client/apps/hash'
import { layouts } from '@/client/apps/layouts'
import { settings } from '@/client/apps/settings'
import type { AppManifest, Edition } from './types'

export type * from './types'

export const APPS: readonly AppManifest[] = [settings, layouts, hash, about]

export function getApp(id: string): AppManifest | undefined {
  return APPS.find((a) => a.id === id)
}

export function appsForEdition(edition: Edition): AppManifest[] {
  return APPS.filter((a) => a.editions.includes(edition))
}
