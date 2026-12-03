import { Check, ExternalLink, KeyRound, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '@/client/lib/api'
import { notify } from '@/client/os/notify'
import type { AppWindowProps } from '@/client/registry/types'
import { fetchProviderStatus } from '@/client/tools/run'
import { Badge, Button, Input, Section } from '@/client/ui'
import { PROVIDERS, type ProviderMeta, type ProviderStatus } from '@/shared/providers'

/** Extra keys used by later features (AI, devices, alerts). */
export const EXTRA_KEYS: { name: string; label: string; url?: string }[] = [
  {
    name: 'anthropic',
    label: 'Anthropic (Claude API)',
    url: 'https://console.anthropic.com/settings/keys',
  },
  {
    name: 'tailscale',
    label: 'Tailscale API',
    url: 'https://login.tailscale.com/admin/settings/keys',
  },
  {
    name: 'telegram',
    label: 'Telegram Bot Token',
    url: 'https://core.telegram.org/bots#how-do-i-create-a-bot',
  },
  { name: 'discord', label: 'Discord Webhook URL' },
  {
    name: 'ntfy',
    label: 'ntfy Access Token (optional)',
    url: 'https://docs.ntfy.sh/config/#access-tokens',
  },
  { name: 'smtp', label: 'SMTP-Passwort' },
]

interface KeyInfo {
  name: string
  hint: string
  updatedAt: string
}

export default function KeysWindow({ initialInput }: AppWindowProps) {
  const { t } = useTranslation()
  const [keys, setKeys] = useState<KeyInfo[]>([])
  const [status, setStatus] = useState<ProviderStatus[]>([])
  const reload = useCallback(async () => {
    setKeys(await api<KeyInfo[]>('/keys'))
    setStatus(await fetchProviderStatus())
  }, [])
  useEffect(() => {
    void Promise.resolve().then(reload)
  }, [reload])

  const providers = Object.values(PROVIDERS as Record<string, ProviderMeta>).filter(
    (p) => p.keyName,
  )
  const rows = [
    ...providers.map((p) => ({
      name: p.keyName!,
      label: p.name,
      url: p.keyUrl,
      required: !!p.keyRequired,
      usage: status.find((s) => s.id === p.id),
    })),
    ...EXTRA_KEYS.map((k) => ({ ...k, required: false, usage: undefined })),
  ]

  return (
    <div className="flex flex-col gap-4 p-4">
      <p className="text-[13px] text-fg-2">{t('apps.keys.intro')}</p>
      <Section title={t('apps.keys.list')}>
        <ul className="flex flex-col gap-1.5">
          {rows.map((r) => (
            <KeyRow
              key={r.name}
              row={r}
              info={keys.find((k) => k.name === r.name)}
              focus={initialInput === r.name}
              onChange={reload}
            />
          ))}
        </ul>
      </Section>
      <p className="text-xs text-fg-3">{t('apps.keys.storage')}</p>
    </div>
  )
}

function KeyRow({
  row,
  info,
  focus,
  onChange,
}: {
  row: {
    name: string
    label: string
    url?: string | undefined
    required: boolean
    usage?: ProviderStatus | undefined
  }
  info?: KeyInfo
  focus: boolean
  onChange: () => void
}) {
  const { t } = useTranslation()
  const [value, setValue] = useState('')
  const [open, setOpen] = useState(focus)
  const save = async () => {
    await api(`/keys/${row.name}`, { method: 'PUT', body: JSON.stringify({ value }) })
    setValue('')
    setOpen(false)
    notify({ kind: 'success', title: t('apps.keys.saved', { name: row.label }) })
    onChange()
  }
  const remove = async () => {
    await api(`/keys/${row.name}`, { method: 'DELETE' })
    onChange()
  }
  return (
    <li
      className="rounded-control border border-line-subtle bg-surface-2 px-3 py-2"
      data-testid={`key-${row.name}`}
    >
      <div className="flex flex-wrap items-center gap-2 text-[13px]">
        <KeyRound className={info ? 'size-4 text-success' : 'size-4 text-fg-3'} />
        <span className="font-medium">{row.label}</span>
        {info ? (
          <Badge tone="success">
            <Check className="size-3" /> {info.hint}
          </Badge>
        ) : row.required ? (
          <Badge tone="warning">{t('apps.keys.needed')}</Badge>
        ) : (
          <Badge>{t('apps.keys.optional')}</Badge>
        )}
        {row.usage?.perDay && (
          <span className="text-xs text-fg-3 tnum">
            {t('apps.keys.usage', { used: row.usage.usedToday, max: row.usage.perDay })}
          </span>
        )}
        <div className="ml-auto flex items-center gap-1">
          {row.url && (
            <a
              href={row.url}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-1 text-xs text-accent-text hover:underline"
            >
              {t('tools.getKey')} <ExternalLink className="size-3" />
            </a>
          )}
          <Button size="sm" variant="ghost" onClick={() => setOpen((o) => !o)}>
            {info ? t('apps.keys.replace') : t('common.add')}
          </Button>
          {info && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void remove()}
              aria-label={t('common.delete')}
            >
              <Trash2 className="size-3.5" />
            </Button>
          )}
        </div>
      </div>
      {open && (
        <form className="mt-2 flex gap-2" onSubmit={(e) => (e.preventDefault(), void save())}>
          <Input
            type="password"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={t('apps.keys.paste')}
            aria-label={row.label}
            autoComplete="off"
            autoFocus
            className="min-w-0 flex-1 font-mono"
          />
          <Button type="submit" variant="primary" disabled={!value.trim()}>
            {t('common.save')}
          </Button>
        </form>
      )}
    </li>
  )
}
