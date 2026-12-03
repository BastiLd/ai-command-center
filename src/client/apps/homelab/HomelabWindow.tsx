import { Plus, RotateCw, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '@/client/lib/api'
import { useWindows } from '@/client/os/windows'
import { Badge, Button, ErrorBox, Input, Section, Select } from '@/client/ui'

type IType = 'portainer' | 'proxmox' | 'homeassistant' | 'fritzbox'
interface Integration {
  id: string
  type: IType
  name: string
  url: string
  keyName: string
  extra?: string
}
interface Settings {
  integrations: Integration[]
  tailnet: string
  demo: boolean
}
interface Summary {
  id: string
  type: IType
  name: string
  demo: boolean
  ok: boolean
  error?: string
  items: { name: string; state: string; detail?: string }[]
}

const GOOD = /running|on|an|verbunden|online|home|aktuell|\d/i

export default function HomelabWindow() {
  const { t } = useTranslation()
  const [sum, setSum] = useState<Summary[] | null>(null)
  const [settings, setSettings] = useState<Settings | null>(null)
  const [draft, setDraft] = useState<Integration>({
    id: '',
    type: 'portainer',
    name: '',
    url: 'https://',
    keyName: 'portainer',
  })
  const load = useCallback(async () => {
    setSettings(await api<Settings>('/homelab/settings'))
    setSum(await api<Summary[]>('/homelab'))
  }, [])
  useEffect(() => {
    void Promise.resolve().then(load)
  }, [load])
  const save = async (s: Partial<Settings>) => {
    setSettings(
      await api<Settings>('/homelab/settings', { method: 'PUT', body: JSON.stringify(s) }),
    )
    setSum(await api<Summary[]>('/homelab'))
  }

  return (
    <div className="flex flex-col gap-5 p-4">
      <Section
        title={t('apps.homelab.overview')}
        actions={
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void load()}
            aria-label={t('common.refresh')}
          >
            <RotateCw className="size-3.5" />
          </Button>
        }
      >
        {sum?.some((s) => s.demo) && (
          <p className="rounded-control bg-info-subtle px-3 py-1.5 text-xs text-info">
            {t('apps.homelab.demo')}
          </p>
        )}
        <div className="grid gap-2 [grid-template-columns:repeat(auto-fill,minmax(260px,1fr))]">
          {sum?.map((s) => (
            <section
              key={s.id}
              className="flex flex-col gap-1.5 rounded-tile border border-line-subtle bg-surface-2 p-3"
            >
              <div className="flex items-center gap-2 text-[13px]">
                <span className="font-medium">
                  {s.demo ? t(`apps.homelab.types.${s.type}`) : s.name}
                </span>
                <Badge>{t(`apps.homelab.types.${s.type}`)}</Badge>
                {s.demo && <Badge tone="info">Demo</Badge>}
              </div>
              {s.error && <ErrorBox>{s.error}</ErrorBox>}
              <ul className="flex flex-col gap-0.5 text-xs">
                {s.items.map((i) => (
                  <li key={i.name} className="flex items-center gap-2">
                    <span
                      className={`size-1.5 flex-none rounded-full ${GOOD.test(i.state) && !/stopped|exited|off$/.test(i.state) ? 'bg-success' : 'bg-fg-3'}`}
                    />
                    <span className="min-w-0 flex-1 truncate" data-sensitive>
                      {i.name}
                    </span>
                    <span className="text-fg-2">{i.state}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </Section>

      {settings && (
        <Section title={t('apps.homelab.integrations')}>
          <ul className="flex flex-col gap-1">
            {settings.integrations.map((i) => (
              <li
                key={i.id}
                className="flex items-center gap-2 rounded-control bg-surface-2 px-3 py-1.5 text-[13px]"
              >
                <Badge>{t(`apps.homelab.types.${i.type}`)}</Badge>
                <span className="font-medium">{i.name}</span>
                <span
                  className="min-w-0 flex-1 truncate font-mono text-xs text-fg-3"
                  data-sensitive
                >
                  {i.url}
                </span>
                <button
                  type="button"
                  aria-label={t('common.delete')}
                  onClick={() =>
                    void save({ integrations: settings.integrations.filter((x) => x.id !== i.id) })
                  }
                  className="text-fg-3 hover:text-danger"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
          <form
            className="grid gap-2 rounded-tile border border-line-subtle p-3 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault()
              void save({
                integrations: [
                  ...settings.integrations,
                  { ...draft, id: `i${Date.now().toString(36)}` },
                ],
              })
              setDraft({ ...draft, name: '', url: 'https://' })
            }}
          >
            <Select
              value={draft.type}
              onChange={(e) =>
                setDraft({ ...draft, type: e.target.value as IType, keyName: e.target.value })
              }
              aria-label={t('apps.homelab.type')}
            >
              {(['portainer', 'proxmox', 'homeassistant', 'fritzbox'] as const).map((x) => (
                <option key={x} value={x}>
                  {t(`apps.homelab.types.${x}`)}
                </option>
              ))}
            </Select>
            <Input
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              placeholder={t('apps.homelab.name')}
              aria-label={t('apps.homelab.name')}
              required
            />
            <Input
              value={draft.url}
              onChange={(e) => setDraft({ ...draft, url: e.target.value })}
              placeholder="https://192.168.1.10:9443"
              aria-label="URL"
              className="font-mono"
              required
            />
            <Input
              value={draft.keyName}
              onChange={(e) => setDraft({ ...draft, keyName: e.target.value.toLowerCase() })}
              placeholder={t('apps.homelab.keyName')}
              aria-label={t('apps.homelab.keyName')}
              className="font-mono"
            />
            <Input
              value={draft.extra ?? ''}
              onChange={(e) => setDraft({ ...draft, extra: e.target.value })}
              placeholder={t(`apps.homelab.extra.${draft.type}`)}
              aria-label={t('apps.homelab.extraLabel')}
              className="sm:col-span-2"
            />
            <div className="flex gap-2 sm:col-span-2">
              <Button type="submit" variant="primary">
                <Plus className="size-4" /> {t('common.add')}
              </Button>
              <Button
                variant="ghost"
                onClick={() => useWindows.getState().open('keys', { initialInput: draft.keyName })}
              >
                {t('apps.homelab.addToken')}
              </Button>
            </div>
          </form>
          <label className="flex items-center gap-2 text-[13px]">
            <input
              type="checkbox"
              checked={settings.demo}
              onChange={(e) => void save({ demo: e.target.checked })}
              className="accent-[var(--accent)]"
            />{' '}
            {t('apps.homelab.showDemo')}
          </label>
          <p className="text-xs text-fg-3">{t('apps.homelab.hint')}</p>
        </Section>
      )}
    </div>
  )
}
