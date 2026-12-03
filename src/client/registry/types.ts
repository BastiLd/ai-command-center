import type { ComponentType, LazyExoticComponent } from 'react'
import type { LucideIcon } from 'lucide-react'

export type Edition = 'full' | 'lite'
export type AppCategory =
  | 'system'
  | 'network'
  | 'threat-intel'
  | 'identity'
  | 'geo'
  | 'utilities'
  | 'devices'
  | 'homelab'
  | 'ai'
  | 'hobby'
export type Capability = 'local' | 'api' | 'deeplink' | 'embed'
export type InputKind =
  | 'ipv4'
  | 'ipv6'
  | 'cidr'
  | 'domain'
  | 'url'
  | 'email'
  | 'md5'
  | 'sha1'
  | 'sha256'
  | 'asn'
  | 'username'
  | 'mac'
  | 'coordinates'
  | 'text'
  | 'file'
  | 'image'

export interface AppWindowProps {
  windowId: string
  initialInput?: string
}

export interface AppManifest {
  /** kebab-case, unique */
  id: string
  /** i18n key, e.g. 'apps.hash.title' */
  titleKey: string
  descriptionKey: string
  icon: LucideIcon
  category: AppCategory
  capabilities: Capability[]
  /** editions this app is available in */
  editions: Edition[]
  requires?: { backend?: boolean; apiKeys?: string[] }
  /** for input detection (phase 2) */
  accepts?: InputKind[]
  /** px */
  defaultSize: { w: number; h: number }
  minSize?: { w: number; h: number }
  singleton?: boolean
  /** search terms (command palette) */
  keywords?: string[]
  Window: LazyExoticComponent<ComponentType<AppWindowProps>>
}
