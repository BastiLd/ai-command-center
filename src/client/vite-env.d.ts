/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_EDITION: 'full' | 'lite'
}

declare const __APP_VERSION__: string

declare module 'virtual:acc-themes.css'
