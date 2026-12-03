import { SwatchBook } from 'lucide-react'
import { lazy } from 'react'
import type { AppManifest } from '@/client/registry/types'

export const themeEditor: AppManifest = {
  id: 'theme-editor',
  titleKey: 'apps.theme-editor.title',
  descriptionKey: 'apps.theme-editor.description',
  icon: SwatchBook,
  category: 'system',
  capabilities: ['local'],
  editions: ['full', 'lite'],
  defaultSize: { w: 720, h: 620 },
  minSize: { w: 360, h: 320 },
  singleton: true,
  keywords: ['theme', 'farben', 'editor', 'design', 'akzent'],
  Window: lazy(() => import('./ThemeEditorWindow')),
}
