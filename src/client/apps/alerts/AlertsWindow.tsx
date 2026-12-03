import { BellRing, CheckCheck, Play, Send } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api, ApiError } from '@/client/lib/api'
import { notify } from '@/client/os/notify'
import { subscribePush } from '@/client/os/push'
import { Badge, Button, Input, Section, Segmented } from '@/client/ui'

type Tab = 'inbox' | 'rules' | 'channels'
interface Alert {
  id: number
  level: string
  title: string
  body: string
  read: number
  created_at: string
}
interface Rule {
  id: string
  type: string
  name: string
  enabled: boolean
  params: Record<string, unknown>
  channels: string[]
}
interface Channels {
  push: boolean
  ntfy: { enabled: boolean; url: string }
  telegram: { enabled: boolean; chatId: string }
  discord: { enabled: boolean }
  email: {
    enabled: boolean
    host: string
    port: number
    secure: boolean
    user: string
    from: string
    to: string
  }
  secrets: Record<string, boolean>
}
const CHANNELS = ['push', 'ntfy', 'telegram', 'discord', 'email'] as const
const PARAM: Record<string, string> = {
  'status-page': 'pages',
  'device-offline': 'names',
  'kev-keyword': 'keywords',
  'cert-expiry': 'hosts',
  'http-down': 'urls',
}

export default function AlertsWindow() {
  const { t } = useTranslation()
  const [tab, setTab] = useState<Tab>('inbox')
  return (
    <div className="flex h-full flex-col">
      <div className="flex-none border-b border-line-subtle px-3 py-2">
        <Segmented
          label={t('apps.alerts.title')}
          value={tab}
          onChange={setTab}
          options={(['inbox', 'rules', 'channels'] as const).map((v) => ({
            value: v,
            label: t(`apps.alerts.tabs.${v}`),
          }))}
        />
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-4">
        {tab === 'inbox' && <Inbox />}
        {tab === 'rules' && <Rules />}
        {tab === 'channels' && <ChannelsView />}
      </div>
    </div>
  )
}

function Inbox() {
  const { t, i18n } = useTranslation()
  const [data, setData] = useState<{ items: Alert[]; unread: number } | null>(null)
  const load = useCallback(
    () => api<{ items: Alert[]; unread: number }>('/alerts').then(setData),
    [],
  )
  useEffect(() => {
    void Promise.resolve().then(load)
  }, [load])
  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2">
        <Button
          size="sm"
          onClick={async () => {
            const r = await api<{ created: number }>('/alerts/run', { method: 'POST' })
            notify({ kind: 'info', title: t('apps.alerts.checked', { count: r.created }) })
            void load()
          }}
        >
          <Play className="size-3.5" /> {t('apps.alerts.runNow')}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={async () => (await api('/alerts/read-all', { method: 'POST' }), void load())}
        >
          <CheckCheck className="size-3.5" /> {t('apps.alerts.readAll')}
        </Button>
      </div>
      <ul className="flex flex-col gap-1.5">
        {data?.items.map((a) => (
          <li
            key={a.id}
            className={`rounded-control border px-3 py-2 text-[13px] ${a.read ? 'border-line-subtle' : 'border-accent/50 bg-accent-subtle'}`}
            onClick={async () =>
              !a.read && (await api(`/alerts/${a.id}/read`, { method: 'POST' }), void load())
            }
          >
            <div className="flex items-center gap-2">
              <Badge
                tone={
                  a.level === 'critical' ? 'danger' : a.level === 'warning' ? 'warning' : 'info'
                }
              >
                {t(`apps.alerts.levels.${a.level}`)}
              </Badge>
              <span className="min-w-0 flex-1 font-medium" data-sensitive>
                {a.title}
              </span>
              <span className="text-xs text-fg-3 tnum">
                {new Date(a.created_at).toLocaleString(i18n.language, {
                  dateStyle: 'short',
                  timeStyle: 'short',
                })}
              </span>
            </div>
            {a.body && (
              <p className="mt-1 text-xs whitespace-pre-wrap text-fg-2" data-sensitive>
                {a.body}
              </p>
            )}
          </li>
        ))}
        {data && data.items.length === 0 && (
          <li className="text-[13px] text-fg-3">{t('apps.alerts.empty')}</li>
        )}
      </ul>
    </div>
  )
}

function Rules() {
  const { t } = useTranslation()
  const [rules, setRules] = useState<Rule[] | null>(null)
  useEffect(() => {
    void api<Rule[]>('/alerts/rules').then(setRules)
  }, [])
  if (!rules) return null
  const save = async (next: Rule[]) =>
    setRules(await api<Rule[]>('/alerts/rules', { method: 'PUT', body: JSON.stringify(next) }))
  const upd = (i: number, p: Partial<Rule>) =>
    setRules(rules.map((r, j) => (j === i ? { ...r, ...p } : r)))
  return (
    <div className="flex flex-col gap-3">
      {rules.map((r, i) => {
        const key = PARAM[r.type]!
        const list = (r.params[key] as string[] | undefined) ?? []
        return (
          <section
            key={r.id}
            className="flex flex-col gap-2 rounded-tile border border-line-subtle bg-surface-2 p-3 text-[13px]"
          >
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={r.enabled}
                onChange={(e) => upd(i, { enabled: e.target.checked })}
                className="accent-[var(--accent)]"
              />
              <span className="font-medium">{t(`apps.alerts.types.${r.type}`)}</span>
            </label>
            <Input
              defaultValue={list.join(', ')}
              onBlur={(e) =>
                upd(i, {
                  params: {
                    ...r.params,
                    [key]: e.target.value
                      .split(',')
                      .map((x) => x.trim())
                      .filter(Boolean),
                  },
                })
              }
              placeholder={t(`apps.alerts.params.${r.type}`)}
              aria-label={t(`apps.alerts.params.${r.type}`)}
              className="font-mono text-xs"
            />
            {r.type === 'cert-expiry' && (
              <label className="flex items-center gap-2 text-xs text-fg-2">
                {t('apps.alerts.daysBefore')}{' '}
                <Input
                  type="number"
                  min={1}
                  value={Number(r.params.days ?? 14)}
                  onChange={(e) =>
                    upd(i, { params: { ...r.params, days: Number(e.target.value) } })
                  }
                  className="w-20"
                />
              </label>
            )}
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="text-fg-3">{t('apps.alerts.alsoVia')}</span>
              {CHANNELS.map((c) => (
                <label key={c} className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={r.channels.includes(c)}
                    onChange={(e) =>
                      upd(i, {
                        channels: e.target.checked
                          ? [...r.channels, c]
                          : r.channels.filter((x) => x !== c),
                      })
                    }
                    className="accent-[var(--accent)]"
                  />
                  {t(`apps.alerts.channels.${c}`)}
                </label>
              ))}
            </div>
          </section>
        )
      })}
      <div className="flex gap-2">
        <Button
          variant="primary"
          onClick={() =>
            void save(rules).then(() => notify({ kind: 'success', title: t('apps.alerts.saved') }))
          }
        >
          {t('common.save')}
        </Button>
        <Button
          variant="ghost"
          onClick={async () =>
            setRules(await api<Rule[]>('/alerts/rules/reset', { method: 'POST' }))
          }
        >
          {t('common.reset')}
        </Button>
      </div>
      <p className="text-xs text-fg-3">{t('apps.alerts.rulesHint')}</p>
    </div>
  )
}

function ChannelsView() {
  const { t } = useTranslation()
  const [c, setC] = useState<Channels | null>(null)
  const load = useCallback(() => api<Channels>('/alerts/channels').then(setC), [])
  useEffect(() => {
    void Promise.resolve().then(load)
  }, [load])
  if (!c) return null
  const save = async (p: Partial<Channels>) => {
    await api('/alerts/channels', { method: 'PUT', body: JSON.stringify(p) })
    void load()
  }
  const test = async (channel: string) => {
    try {
      await api('/alerts/test', { method: 'POST', body: JSON.stringify({ channel }) })
      notify({ kind: 'success', title: t('apps.alerts.testSent') })
    } catch (e) {
      notify({
        kind: 'danger',
        title: t('apps.alerts.testFailed'),
        body: e instanceof ApiError ? e.message : String(e),
      })
    }
  }
  const testBtn = (ch: string) => (
    <Button size="sm" variant="ghost" onClick={() => void test(ch)}>
      <Send className="size-3.5" /> {t('apps.alerts.test')}
    </Button>
  )
  return (
    <div className="flex flex-col gap-4 text-[13px]">
      <Section title={t('apps.alerts.channels.push')} actions={testBtn('push')}>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            onClick={async () => {
              try {
                await subscribePush()
                await save({ push: true })
                notify({ kind: 'success', title: t('apps.alerts.pushOn') })
              } catch (e) {
                notify({
                  kind: 'danger',
                  title: t('apps.alerts.pushFailed'),
                  body: (e as Error).message,
                })
              }
            }}
          >
            <BellRing className="size-3.5" /> {t('apps.alerts.pushEnable')}
          </Button>
          {c.push && <Badge tone="success">{t('apps.alerts.active')}</Badge>}
        </div>
        <p className="text-xs text-fg-3">{t('apps.alerts.pushHint')}</p>
      </Section>
      <Section title="ntfy" actions={testBtn('ntfy')}>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={c.ntfy.enabled}
            onChange={(e) => void save({ ntfy: { ...c.ntfy, enabled: e.target.checked } })}
            className="accent-[var(--accent)]"
          />{' '}
          {t('apps.alerts.enabled')}
        </label>
        <Input
          defaultValue={c.ntfy.url}
          onBlur={(e) => void save({ ntfy: { ...c.ntfy, url: e.target.value } })}
          placeholder="https://ntfy.sh/mein-geheimes-topic"
          aria-label="ntfy URL"
          className="font-mono text-xs"
        />
      </Section>
      <Section title="Telegram" actions={testBtn('telegram')}>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={c.telegram.enabled}
            onChange={(e) => void save({ telegram: { ...c.telegram, enabled: e.target.checked } })}
            className="accent-[var(--accent)]"
          />{' '}
          {t('apps.alerts.enabled')}{' '}
          {!c.secrets.telegram && (
            <Badge tone="warning">{t('apps.alerts.needsSecret', { name: 'telegram' })}</Badge>
          )}
        </label>
        <Input
          defaultValue={c.telegram.chatId}
          onBlur={(e) => void save({ telegram: { ...c.telegram, chatId: e.target.value } })}
          placeholder="Chat-ID"
          aria-label="Telegram Chat-ID"
          className="font-mono text-xs"
        />
      </Section>
      <Section title="Discord" actions={testBtn('discord')}>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={c.discord.enabled}
            onChange={(e) => void save({ discord: { enabled: e.target.checked } })}
            className="accent-[var(--accent)]"
          />{' '}
          {t('apps.alerts.enabled')}{' '}
          {!c.secrets.discord && (
            <Badge tone="warning">{t('apps.alerts.needsSecret', { name: 'discord' })}</Badge>
          )}
        </label>
      </Section>
      <Section title={t('apps.alerts.channels.email')} actions={testBtn('email')}>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={c.email.enabled}
            onChange={(e) => void save({ email: { ...c.email, enabled: e.target.checked } })}
            className="accent-[var(--accent)]"
          />{' '}
          {t('apps.alerts.enabled')}{' '}
          {!c.secrets.smtp && (
            <Badge tone="warning">{t('apps.alerts.needsSecret', { name: 'smtp' })}</Badge>
          )}
        </label>
        <div className="grid gap-2 sm:grid-cols-2">
          {(['host', 'user', 'from', 'to'] as const).map((k) => (
            <Input
              key={k}
              defaultValue={c.email[k]}
              onBlur={(e) => void save({ email: { ...c.email, [k]: e.target.value } })}
              placeholder={t(`apps.alerts.smtp.${k}`)}
              aria-label={t(`apps.alerts.smtp.${k}`)}
            />
          ))}
          <Input
            type="number"
            defaultValue={c.email.port}
            onBlur={(e) => void save({ email: { ...c.email, port: Number(e.target.value) } })}
            aria-label="Port"
          />
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={c.email.secure}
              onChange={(e) => void save({ email: { ...c.email, secure: e.target.checked } })}
              className="accent-[var(--accent)]"
            />{' '}
            TLS (465)
          </label>
        </div>
      </Section>
      <p className="text-xs text-fg-3">{t('apps.alerts.channelsHint')}</p>
    </div>
  )
}
