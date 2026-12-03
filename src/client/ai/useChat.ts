import { create } from 'zustand'
import { api } from '@/client/lib/api'
import { useLayouts } from '@/client/os/layouts'
import { notify } from '@/client/os/notify'
import { useWindows } from '@/client/os/windows'
import { i18n } from '@/client/i18n'

export type PermissionMode = 'ask' | 'auto-read' | 'plan' | 'bypass'
export const MODES: PermissionMode[] = ['ask', 'auto-read', 'plan', 'bypass']
export type FilterMode = 'technical' | 'pseudonymized' | 'all'

export interface AiSettings {
  provider: 'claude' | 'ollama'
  model: string
  ollamaModel: string
  mode: PermissionMode
  effort: 'low' | 'medium' | 'high'
  filter: { claude: FilterMode; ollama: FilterMode }
  budgetUsd: number
}

export interface ToolCallView {
  id: string
  name: string
  input?: unknown
  kind?: string
  status: 'pending' | 'running' | 'ok' | 'error' | 'declined'
  preview?: string
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  tools: ToolCallView[]
  notice?: string
  error?: string
}

interface ChatState {
  conversationId: string | null
  messages: ChatMessage[]
  streaming: boolean
  settings: AiSettings | null
  models: { id: string; label: string; input: number; output: number }[]
  monthUsd: number | null
  budgetWarning: boolean
  abort: AbortController | null
  loadSettings(): Promise<void>
  updateSettings(patch: Partial<AiSettings>): Promise<void>
  cycleMode(): void
  newChat(): void
  loadConversation(id: string): Promise<void>
  send(text: string): Promise<void>
  stop(): void
  approve(id: string, ok: boolean): Promise<void>
}

let seq = 0
const mid = () => `m${Date.now().toString(36)}${(++seq).toString(36)}`

/** Executes UI actions requested by the assistant (open app, layouts). */
function runClientAction(a: { type: string; [k: string]: unknown }) {
  if (a.type === 'open_app')
    useWindows
      .getState()
      .open(String(a.appId), typeof a.input === 'string' ? { initialInput: a.input } : {})
  else if (a.type === 'apply_layout') useLayouts.getState().apply(String(a.layoutId))
  else if (a.type === 'save_layout') useLayouts.getState().saveCurrent(String(a.name))
}

export const useChat = create<ChatState>()((set, get) => {
  const patchLast = (fn: (m: ChatMessage) => ChatMessage) =>
    set((s) => ({ messages: s.messages.map((m, i) => (i === s.messages.length - 1 ? fn(m) : m)) }))
  const patchTool = (id: string, fn: (t: ToolCallView) => ToolCallView) =>
    set((s) => ({
      messages: s.messages.map((m) =>
        m.tools.some((t) => t.id === id)
          ? { ...m, tools: m.tools.map((t) => (t.id === id ? fn(t) : t)) }
          : m,
      ),
    }))
  const ensureTool = (id: string, name: string, extra: Partial<ToolCallView>) => {
    const exists = get().messages.some((m) => m.tools.some((t) => t.id === id))
    if (exists) patchTool(id, (t) => ({ ...t, ...extra }))
    else
      patchLast((m) => ({ ...m, tools: [...m.tools, { id, name, status: 'running', ...extra }] }))
  }

  return {
    conversationId: null,
    messages: [],
    streaming: false,
    settings: null,
    models: [],
    monthUsd: null,
    budgetWarning: false,
    abort: null,

    async loadSettings() {
      const r = await api<{ settings: AiSettings; models: ChatState['models'] }>('/ai/settings')
      const u = await api<{ total: number }>('/ai/usage').catch(() => null)
      set({ settings: r.settings, models: r.models, monthUsd: u?.total ?? null })
    },

    async updateSettings(patch) {
      const next = await api<AiSettings>('/ai/settings', {
        method: 'PUT',
        body: JSON.stringify(patch),
      })
      set({ settings: next })
    },

    cycleMode() {
      const s = get().settings
      if (!s) return
      const mode = MODES[(MODES.indexOf(s.mode) + 1) % MODES.length]!
      void get().updateSettings({ mode })
      notify(
        {
          kind: mode === 'bypass' ? 'warning' : 'info',
          title: i18n.t('ai.modeChanged', { mode: i18n.t(`ai.modes.${mode}`) }),
        },
        2000,
      )
    },

    newChat() {
      get().abort?.abort()
      set({
        conversationId: null,
        messages: [],
        streaming: false,
        abort: null,
        budgetWarning: false,
      })
    },

    async loadConversation(id) {
      get().abort?.abort()
      const c = await api<{
        id: string
        messages: {
          id: number
          role: string
          text: string
          tools?: { id: string; name: string }[]
        }[]
      }>(`/ai/conversations/${id}`)
      set({
        conversationId: c.id,
        streaming: false,
        abort: null,
        messages: c.messages.map((m) => ({
          id: String(m.id),
          role: m.role === 'user' ? 'user' : 'assistant',
          text: m.text,
          tools: (m.tools ?? []).map((t) => ({ id: t.id, name: t.name, status: 'ok' as const })),
        })),
      })
    },

    async send(text) {
      if (get().streaming || !text.trim()) return
      const abort = new AbortController()
      set((s) => ({
        streaming: true,
        abort,
        budgetWarning: false,
        messages: [
          ...s.messages,
          { id: mid(), role: 'user', text, tools: [] },
          { id: mid(), role: 'assistant', text: '', tools: [] },
        ],
      }))
      try {
        const res = await fetch('/api/ai/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-ACC-Request': '1' },
          body: JSON.stringify({
            message: text,
            ...(get().conversationId ? { conversationId: get().conversationId } : {}),
          }),
          signal: abort.signal,
        })
        if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`)
        const reader = res.body.getReader()
        const dec = new TextDecoder()
        let buf = ''
        for (;;) {
          const { value, done } = await reader.read()
          if (done) break
          buf += dec.decode(value, { stream: true })
          let idx: number
          while ((idx = buf.indexOf('\n\n')) >= 0) {
            const raw = buf.slice(0, idx)
            buf = buf.slice(idx + 2)
            const data = raw
              .split('\n')
              .filter((l) => l.startsWith('data:'))
              .map((l) => l.slice(5).trimStart())
              .join('\n')
            if (!data) continue
            handle(JSON.parse(data) as { type: string; [k: string]: unknown })
          }
        }
      } catch (e) {
        if (!abort.signal.aborted) patchLast((m) => ({ ...m, error: (e as Error).message }))
      } finally {
        set({ streaming: false, abort: null })
      }

      function handle(e: { type: string; [k: string]: unknown }) {
        switch (e.type) {
          case 'meta':
            set({ conversationId: String(e.conversationId) })
            break
          case 'text': {
            // text after finished tool calls starts a new bubble so the transcript stays readable
            const last = get().messages.at(-1)
            const toolsDone =
              !!last &&
              last.tools.length > 0 &&
              last.tools.every((t) => t.status !== 'pending' && t.status !== 'running')
            if (toolsDone)
              set((s) => ({
                messages: [
                  ...s.messages,
                  { id: mid(), role: 'assistant', text: String(e.delta), tools: [] },
                ],
              }))
            else patchLast((m) => ({ ...m, text: m.text + String(e.delta) }))
            break
          }
          case 'tool_request':
            ensureTool(String(e.id), String(e.name), {
              status: 'pending',
              input: e.input,
              kind: String(e.kind),
            })
            break
          case 'tool_start':
            ensureTool(String(e.id), String(e.name), { status: 'running', input: e.input })
            break
          case 'tool_result':
            ensureTool(String(e.id), String(e.name), {
              status: e.declined ? 'declined' : e.ok ? 'ok' : 'error',
              preview: String(e.preview ?? ''),
            })
            break
          case 'client_action':
            runClientAction(e.action as { type: string })
            break
          case 'usage':
            set({ monthUsd: Number(e.monthUsd) })
            break
          case 'budget_warning':
            set({ budgetWarning: true })
            break
          case 'notice':
            patchLast((m) => ({ ...m, notice: String(e.message) }))
            break
          case 'error':
            patchLast((m) => ({
              ...m,
              error: i18n.t(`ai.errors.${String(e.code)}`, { defaultValue: String(e.message) }),
            }))
            break
        }
      }
    },

    stop() {
      get().abort?.abort()
    },

    async approve(id, ok) {
      await api('/ai/approve', { method: 'POST', body: JSON.stringify({ id, approved: ok }) })
      patchTool(id, (t) => ({ ...t, status: ok ? 'running' : 'declined' }))
    },
  }
})
