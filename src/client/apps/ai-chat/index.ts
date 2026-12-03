import { Bot } from 'lucide-react'
import { lazy } from 'react'
import type { AppManifest } from '@/client/registry/types'

export const aiChat: AppManifest = {
  id: 'ai-chat',
  titleKey: 'apps.ai-chat.title',
  descriptionKey: 'apps.ai-chat.description',
  icon: Bot,
  category: 'ai',
  capabilities: ['api'],
  editions: ['full'],
  requires: { backend: true },
  accepts: ['text'],
  defaultSize: { w: 720, h: 640 },
  minSize: { w: 360, h: 360 },
  singleton: true,
  keywords: ['ki', 'ai', 'claude', 'ollama', 'chat', 'assistent', 'assistant'],
  Window: lazy(() => import('./AiChatWindow')),
}
