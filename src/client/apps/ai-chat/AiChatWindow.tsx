import { Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChatPanel } from '@/client/ai/ChatPanel'
import { MODES, useChat, type FilterMode } from '@/client/ai/useChat'
import { api } from '@/client/lib/api'
import type { AppWindowProps } from '@/client/registry/types'
import { Badge, Button, Input, Section, Segmented, Select } from '@/client/ui'

type Tab = 'chat' | 'history' | 'memory' | 'settings'

export default function AiChatWindow({ initialInput }: AppWindowProps) {
  const { t } = useTranslation()
  const [tab, setTab] = useState<Tab>('chat')
  useEffect(() => {
    if (initialInput && !useChat.getState().streaming) void useChat.getState().send(initialInput)
  }, [initialInput])
  return (
    <div className="flex h-full flex-col">
      <div className="flex-none border-b border-line-subtle px-3 py-2">
        <Segmented
          label={t('apps.ai-chat.title')}
          value={tab}
          onChange={setTab}
          options={(['chat', 'history', 'memory', 'settings'] as const).map((v) => ({
            value: v,
            label: t(`ai.tabs.${v}`),
          }))}
        />
      </div>
      <div className="min-h-0 flex-1">
        {tab === 'chat' && <ChatPanel />}
        {tab === 'history' && <History onOpen={() => setTab('chat')} />}
        {tab === 'memory' && <Memory />}
        {tab === 'settings' && <AiSettingsView />}
      </div>
    </div>
  )
}

function History({ onOpen }: { onOpen: () => void }) {
  const { t, i18n } = useTranslation()
  const [list, setList] = useState<
    { id: string; title: string; model: string; updatedAt: string }[]
  >([])
  const load = useCallback(() => api<typeof list>('/ai/conversations').then(setList), [])
  useEffect(() => {
    void Promise.resolve().then(load)
  }, [load])
  return (
    <ul className="flex h-full flex-col gap-1 overflow-auto p-3">
      {list.length === 0 && <li className="text-[13px] text-fg-3">{t('ai.noHistory')}</li>}
      {list.map((c) => (
        <li
          key={c.id}
          className="flex items-center gap-2 rounded-control border border-line-subtle bg-surface-2 px-3 py-2 text-[13px]"
        >
          <button
            type="button"
            className="min-w-0 flex-1 truncate text-left hover:text-accent-text"
            onClick={async () => (await useChat.getState().loadConversation(c.id), onOpen())}
            data-sensitive
          >
            {c.title}
          </button>
          <span className="text-xs text-fg-3 tnum">
            {new Date(c.updatedAt).toLocaleString(i18n.language, {
              dateStyle: 'short',
              timeStyle: 'short',
            })}
          </span>
          <button
            type="button"
            aria-label={t('common.delete')}
            className="text-fg-3 hover:text-danger"
            onClick={async () => (
              await api(`/ai/conversations/${c.id}`, { method: 'DELETE' }),
              load()
            )}
          >
            <Trash2 className="size-3.5" />
          </button>
        </li>
      ))}
    </ul>
  )
}

function Memory() {
  const { t } = useTranslation()
  const [notes, setNotes] = useState<{ id: number; text: string }[]>([])
  const [text, setText] = useState('')
  const load = useCallback(() => api<typeof notes>('/ai/memory').then(setNotes), [])
  useEffect(() => {
    void Promise.resolve().then(load)
  }, [load])
  return (
    <div className="flex h-full flex-col gap-3 overflow-auto p-3">
      <p className="text-xs text-fg-3">{t('ai.memoryHint')}</p>
      <form
        className="flex gap-2"
        onSubmit={async (e) => (
          e.preventDefault(),
          await api('/ai/memory', { method: 'POST', body: JSON.stringify({ text }) }),
          setText(''),
          load()
        )}
      >
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t('ai.memoryPlaceholder')}
          aria-label={t('ai.memoryPlaceholder')}
          className="min-w-0 flex-1"
        />
        <Button type="submit" disabled={text.trim().length < 2}>
          {t('common.add')}
        </Button>
      </form>
      <ul className="flex flex-col gap-1">
        {notes.map((n) => (
          <li
            key={n.id}
            className="flex items-start gap-2 rounded-control bg-surface-2 px-3 py-2 text-[13px]"
          >
            <span className="min-w-0 flex-1" data-sensitive>
              {n.text}
            </span>
            <button
              type="button"
              aria-label={t('common.delete')}
              className="text-fg-3 hover:text-danger"
              onClick={async () => (await api(`/ai/memory/${n.id}`, { method: 'DELETE' }), load())}
            >
              <Trash2 className="size-3.5" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function AiSettingsView() {
  const { t } = useTranslation()
  const settings = useChat((s) => s.settings)
  const models = useChat((s) => s.models)
  const monthUsd = useChat((s) => s.monthUsd)
  const update = useChat((s) => s.updateSettings)
  const [ollama, setOllama] = useState<{ available: boolean; models: { name: string }[] } | null>(
    null,
  )
  useEffect(() => {
    if (!useChat.getState().settings) void useChat.getState().loadSettings()
    api<{ available: boolean; models: { name: string }[] }>('/ai/ollama/models').then(
      setOllama,
      () => setOllama({ available: false, models: [] }),
    )
  }, [])
  if (!settings) return <p className="p-3 text-[13px] text-fg-3">{t('common.loading')}</p>
  const filterOpts = (['technical', 'pseudonymized', 'all'] as FilterMode[]).map((v) => ({
    value: v,
    label: t(`ai.filters.${v}`),
  }))
  return (
    <div className="flex h-full flex-col gap-5 overflow-auto p-4">
      <Section title={t('ai.provider')}>
        <Segmented
          label={t('ai.provider')}
          value={settings.provider}
          onChange={(provider) => void update({ provider })}
          options={[
            { value: 'claude', label: 'Claude' },
            { value: 'ollama', label: t('ai.ollamaLocal') },
          ]}
        />
        {settings.provider === 'claude' ? (
          <Select
            value={settings.model}
            onChange={(e) => void update({ model: e.target.value })}
            aria-label={t('ai.model')}
            className="max-w-sm"
          >
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label} · ${m.input}/${m.output} {t('ai.perMTok')}
              </option>
            ))}
          </Select>
        ) : ollama?.available ? (
          ollama.models.length ? (
            <Select
              value={settings.ollamaModel}
              onChange={(e) => void update({ ollamaModel: e.target.value })}
              aria-label={t('ai.model')}
              className="max-w-sm"
            >
              <option value="">–</option>
              {ollama.models.map((m) => (
                <option key={m.name} value={m.name}>
                  {m.name}
                </option>
              ))}
            </Select>
          ) : (
            <p className="text-[13px] text-fg-2">{t('ai.ollamaNoModels')}</p>
          )
        ) : (
          <p className="text-[13px] text-warning">{t('ai.ollamaOffline')}</p>
        )}
        <Segmented
          label={t('ai.effort')}
          value={settings.effort}
          onChange={(effort) => void update({ effort })}
          options={(['low', 'medium', 'high'] as const).map((v) => ({
            value: v,
            label: t(`ai.efforts.${v}`),
          }))}
        />
      </Section>
      <Section title={t('ai.permissions')}>
        <Segmented
          label={t('ai.permissions')}
          value={settings.mode}
          onChange={(mode) => void update({ mode })}
          options={MODES.map((v) => ({ value: v, label: t(`ai.modes.${v}`) }))}
        />
        <p className="text-xs text-fg-3">{t(`ai.modeDescriptions.${settings.mode}`)}</p>
      </Section>
      <Section title={t('ai.dataFilter')}>
        <div className="flex flex-wrap items-center gap-2 text-[13px]">
          <span className="w-16 text-fg-2">Claude</span>
          <Segmented
            label="Claude"
            value={settings.filter.claude}
            onChange={(v) => void update({ filter: { ...settings.filter, claude: v } })}
            options={filterOpts}
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[13px]">
          <span className="w-16 text-fg-2">Ollama</span>
          <Segmented
            label="Ollama"
            value={settings.filter.ollama}
            onChange={(v) => void update({ filter: { ...settings.filter, ollama: v } })}
            options={filterOpts}
          />
        </div>
        <p className="text-xs text-fg-3">{t('ai.filterHint')}</p>
      </Section>
      <Section title={t('ai.budget')}>
        <div className="flex items-center gap-2 text-[13px]">
          <Input
            type="number"
            min={0}
            step={1}
            value={settings.budgetUsd}
            onChange={(e) => void update({ budgetUsd: Number(e.target.value) })}
            aria-label={t('ai.budget')}
            className="w-24"
          />
          <span className="text-fg-2">USD / {t('ai.month')}</span>
          {monthUsd != null && (
            <Badge
              tone={
                settings.budgetUsd > 0 && monthUsd >= settings.budgetUsd ? 'warning' : 'neutral'
              }
            >
              {t('ai.cost', { usd: monthUsd.toFixed(2) })}
            </Badge>
          )}
        </div>
        <p className="text-xs text-fg-3">{t('ai.budgetHint')}</p>
      </Section>
    </div>
  )
}
