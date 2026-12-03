import {
  Bot,
  Check,
  ChevronDown,
  Loader2,
  Plus,
  Send,
  ShieldAlert,
  Square,
  Wrench,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/client/lib/cn'
import { formatCombo, onShortcut, useShortcuts } from '@/client/os/shortcuts'
import { Badge, Button, Textarea } from '@/client/ui'
import { Markdown } from '@/client/ui/Markdown'
import { useChat, type ChatMessage, type ToolCallView } from './useChat'

const MODE_TONE = { ask: 'neutral', 'auto-read': 'info', plan: 'accent', bypass: 'danger' } as const

export function ChatPanel({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation()
  const messages = useChat((s) => s.messages)
  const streaming = useChat((s) => s.streaming)
  const settings = useChat((s) => s.settings)
  const models = useChat((s) => s.models)
  const monthUsd = useChat((s) => s.monthUsd)
  const budgetWarning = useChat((s) => s.budgetWarning)
  const { send, stop, newChat, cycleMode, loadSettings } = useChat.getState()
  const modeCombo = useShortcuts((s) => s.bindings.aiMode)
  const [text, setText] = useState('')
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!useChat.getState().settings) void loadSettings().catch(() => {})
    return onShortcut('aiMode', () => useChat.getState().cycleMode())
  }, [loadSettings])
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
  }, [messages])

  const modelLabel = settings
    ? settings.provider === 'claude'
      ? (models.find((m) => m.id === settings.model)?.label ?? settings.model)
      : `Ollama · ${settings.ollamaModel || '–'}`
    : ''
  const submit = () => {
    if (!text.trim()) return
    void send(text)
    setText('')
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-none items-center gap-2 border-b border-line-subtle px-3 py-2 text-xs">
        <Bot className="size-4 text-accent-text" />
        <span className="truncate font-medium">{modelLabel}</span>
        {settings && (
          <button
            type="button"
            onClick={cycleMode}
            title={t('ai.modeHint', { combo: formatCombo(modeCombo) })}
            data-testid="ai-mode"
          >
            <Badge tone={MODE_TONE[settings.mode]}>{t(`ai.modes.${settings.mode}`)}</Badge>
          </button>
        )}
        {monthUsd != null && (
          <span className="text-fg-3 tnum" title={t('ai.monthCost')}>
            {t('ai.cost', { usd: monthUsd.toFixed(2) })}
          </span>
        )}
        <Button
          size="sm"
          variant="ghost"
          className="ml-auto"
          onClick={newChat}
          title={t('ai.newChat')}
        >
          <Plus className="size-3.5" /> {!compact && t('ai.newChat')}
        </Button>
      </div>
      {budgetWarning && settings && (
        <p className="flex-none bg-warning-subtle px-3 py-1.5 text-xs text-warning">
          {t('ai.budgetWarning', { budget: settings.budgetUsd })}
        </p>
      )}
      {settings?.mode === 'bypass' && (
        <p className="flex-none bg-danger-subtle px-3 py-1.5 text-xs text-danger">
          {t('ai.bypassWarning')}
        </p>
      )}

      <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto px-3 py-3" aria-live="polite">
        {messages.length === 0 && <Intro />}
        <div className="flex flex-col gap-3">
          {messages.map((m) => (
            <Message key={m.id} m={m} />
          ))}
        </div>
      </div>

      <form
        className="flex flex-none items-end gap-2 border-t border-line-subtle p-2.5"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              submit()
            }
          }}
          rows={Math.min(6, Math.max(1, text.split('\n').length))}
          placeholder={t('ai.placeholder')}
          aria-label={t('ai.placeholder')}
          className="min-h-9 flex-1 resize-none"
          data-ai-input
          data-testid="ai-input"
        />
        {streaming ? (
          <Button variant="danger" onClick={stop} aria-label={t('ai.stop')}>
            <Square className="size-4" />
          </Button>
        ) : (
          <Button type="submit" variant="primary" disabled={!text.trim()} aria-label={t('ai.send')}>
            <Send className="size-4" />
          </Button>
        )}
      </form>
    </div>
  )
}

function Intro() {
  const { t } = useTranslation()
  const send = useChat((s) => s.send)
  const examples = ['ex1', 'ex2', 'ex3', 'ex4'] as const
  return (
    <div className="mx-auto flex max-w-md flex-col gap-3 py-6 text-center text-[13px] text-fg-2">
      <Bot className="mx-auto size-8 text-accent-text" />
      <p>{t('ai.intro')}</p>
      <div className="flex flex-col gap-1.5">
        {examples.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => void send(t(`ai.examples.${k}`))}
            className="rounded-control border border-line-subtle bg-surface-2 px-3 py-2 text-left hover:border-line"
          >
            {t(`ai.examples.${k}`)}
          </button>
        ))}
      </div>
    </div>
  )
}

function Message({ m }: { m: ChatMessage }) {
  const streaming = useChat((s) => s.streaming)
  const isLast = useChat((s) => s.messages.at(-1)?.id === m.id)
  if (m.role === 'user') {
    return (
      <div
        className="ml-auto max-w-[85%] rounded-tile bg-accent-subtle px-3 py-2 text-[13px] whitespace-pre-wrap"
        data-sensitive
      >
        {m.text}
      </div>
    )
  }
  return (
    <div className="flex max-w-full flex-col gap-1.5 text-[13px]" data-testid="ai-message">
      {m.text && (
        <div data-sensitive>
          <Markdown text={m.text} />
        </div>
      )}
      {!m.text && !m.tools.length && streaming && isLast && (
        <Loader2 className="size-4 animate-spin text-fg-3" />
      )}
      {m.tools.map((tc) => (
        <ToolChip key={tc.id} tc={tc} />
      ))}
      {m.notice && <p className="text-xs text-fg-3">{m.notice}</p>}
      {m.error && (
        <p className="rounded-control bg-danger-subtle px-2.5 py-1.5 text-xs text-danger">
          {m.error}
        </p>
      )}
    </div>
  )
}

function ToolChip({ tc }: { tc: ToolCallView }) {
  const { t } = useTranslation()
  const approve = useChat((s) => s.approve)
  const [open, setOpen] = useState(tc.status === 'pending')
  const summary = describe(tc)
  return (
    <div
      className={cn(
        'rounded-control border text-xs',
        tc.status === 'pending'
          ? 'border-warning/50 bg-warning-subtle'
          : 'border-line-subtle bg-surface-2',
      )}
      data-testid="ai-tool"
    >
      <button
        type="button"
        className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left"
        onClick={() => setOpen((o) => !o)}
      >
        {tc.status === 'pending' ? (
          <ShieldAlert className="size-3.5 text-warning" />
        ) : tc.status === 'running' ? (
          <Loader2 className="size-3.5 animate-spin text-fg-3" />
        ) : tc.status === 'ok' ? (
          <Check className="size-3.5 text-success" />
        ) : tc.status === 'declined' ? (
          <X className="size-3.5 text-fg-3" />
        ) : (
          <Wrench className="size-3.5 text-danger" />
        )}
        <span className="min-w-0 flex-1 truncate font-mono" data-sensitive>
          {summary}
        </span>
        <ChevronDown
          className={cn('size-3.5 text-fg-3 transition-transform', open && 'rotate-180')}
        />
      </button>
      {open && (
        <div className="flex flex-col gap-2 border-t border-line-subtle px-2.5 py-2">
          {tc.input !== undefined && (
            <pre className="overflow-auto font-mono text-[11px] whitespace-pre-wrap" data-sensitive>
              {JSON.stringify(tc.input, null, 2)}
            </pre>
          )}
          {tc.preview && (
            <pre
              className="max-h-32 overflow-auto font-mono text-[11px] whitespace-pre-wrap text-fg-2"
              data-sensitive
            >
              {tc.preview}
            </pre>
          )}
          {tc.status === 'pending' && (
            <div className="flex items-center gap-2">
              <span className="text-fg-2">{t(`ai.kinds.${tc.kind ?? 'read'}`)}</span>
              <Button
                size="sm"
                variant="primary"
                onClick={() => void approve(tc.id, true)}
                data-testid="ai-approve"
              >
                {t('ai.allow')}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => void approve(tc.id, false)}>
                {t('ai.deny')}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function describe(tc: ToolCallView): string {
  const i = (tc.input ?? {}) as Record<string, unknown>
  if (tc.name === 'run_lookup')
    return `${String(i.provider ?? '')}.${String(i.op ?? '')}(${String(i.input ?? '')})`
  if (tc.name === 'open_app') return `open_app(${String(i.appId ?? '')})`
  if (tc.name === 'ping' || tc.name === 'check_ports') return `${tc.name}(${String(i.host ?? '')})`
  return tc.name
}
