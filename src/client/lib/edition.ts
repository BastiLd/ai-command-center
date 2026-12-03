import type { Edition } from '@/client/registry/types'

export const EDITION: Edition = import.meta.env.VITE_EDITION === 'lite' ? 'lite' : 'full'
export const APP_VERSION: string = __APP_VERSION__
