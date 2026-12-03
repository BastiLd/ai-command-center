import { Plus, RotateCw, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '@/client/lib/api'
import { EDITION } from '@/client/lib/edition'
import { useOwnTargets, type OwnTarget } from '@/client/os/own-targets'
import { useWindows } from '@/client/os/windows'
import { ExtLink } from '@/client/tools/components'
import { Badge, Button, ErrorBox, Input, Section, Select } from '@/client/ui'
import { detect } from '@/shared/detect'

interface Device {
  id: string
  name: string
  os: string
  addresses: string[]
  online: boolean
  lastSeen: string | null
  updateAvailable?: boolean
  keyExpiry?: string | null
}

export default function DevicesWindow() {
  const { t, i18n } = useTranslation()
  const [devices, setDevices] = useState<{ demo: boolean; devices: Device[] } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [now, setNow] = useState(0)
  const targets = useOwnTargets((s) => s.targets)
  const warn = useOwnTargets((s) => s.warn)
  const [value, setValue] = useState('')
  const [label, setLabel] = useState('')
  const load = useCallback(async () => {
    if (EDITION === 'lite') return
    try {
      setDevices(await api('/devices'))
      setNow(Date.now())
      setError(null)
    } catch (e) {
      setError((e as Error).message)
    }
  }, [])
  useEffect(() => {
    void Promise.resolve().then(load)
    if (!useOwnTargets.getState().loaded) void useOwnTargets.getState().load()
  }, [load])

  const add = () => {
    const d = detect(value)[0]
    if (!d) return
    const kind: OwnTarget['kind'] =
      d.kind === 'ipv4' || d.kind === 'ipv6'
        ? 'ip'
        : d.kind === 'cidr'
          ? 'cidr'
          : d.kind === 'email'
            ? 'email'
            : d.kind === 'domain'
              ? 'domain'
              : 'host'
    useOwnTargets.getState().add({
      value: d.host && d.kind === 'url' ? d.host : d.value,
      kind,
      ...(label ? { label } : {}),
    })
    setValue('')
    setLabel('')
  }

  return (
    <div className="flex flex-col gap-5 p-4">
      {EDITION === 'full' && (
        <Section
          title={t('apps.devices.tailscale')}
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
          {error && <ErrorBox>{error}</ErrorBox>}
          {devices?.demo && (
            <p className="rounded-control bg-info-subtle px-3 py-1.5 text-xs text-info">
              {t('apps.devices.demo')}
            </p>
          )}
          <ul className="grid gap-1.5 [grid-template-columns:repeat(auto-fill,minmax(220px,1fr))]">
            {devices?.devices.map((d) => (
              <li
                key={d.id}
                className="flex flex-col gap-1 rounded-tile border border-line-subtle bg-surface-2 p-3 text-[13px]"
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`size-2 rounded-full ${d.online ? 'bg-success' : 'bg-fg-3'}`}
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1 truncate font-medium" data-sensitive>
                    {d.name}
                  </span>
                  <Badge>{d.os}</Badge>
                </div>
                <span className="font-mono text-xs text-fg-2" data-sensitive>
                  {d.addresses[0]}
                </span>
                <span className="text-xs text-fg-3">
                  {d.online
                    ? t('apps.devices.online')
                    : t('apps.devices.lastSeen', {
                        when: d.lastSeen ? new Date(d.lastSeen).toLocaleString(i18n.language) : '–',
                      })}
                </span>
                <div className="flex flex-wrap gap-1">
                  {d.updateAvailable && <Badge tone="warning">{t('apps.devices.update')}</Badge>}
                  {d.keyExpiry && Date.parse(d.keyExpiry) - now < 14 * 86_400_000 && (
                    <Badge tone="warning">{t('apps.devices.keyExpiry')}</Badge>
                  )}
                  <button
                    type="button"
                    className="text-xs text-accent-text hover:underline"
                    onClick={() =>
                      useWindows.getState().open('net-tools', { initialInput: d.addresses[0] })
                    }
                  >
                    Ping
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <p className="text-xs text-fg-3">{t('apps.devices.tailscaleHint')}</p>
        </Section>
      )}

      <Section title={t('apps.devices.own')}>
        <form className="flex flex-wrap gap-2" onSubmit={(e) => (e.preventDefault(), add())}>
          <Input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={t('apps.devices.ownPlaceholder')}
            aria-label={t('apps.devices.own')}
            className="min-w-0 flex-1 font-mono"
          />
          <Input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={t('apps.devices.label')}
            aria-label={t('apps.devices.label')}
            className="w-40"
          />
          <Button type="submit" disabled={!value.trim()}>
            <Plus className="size-4" />
          </Button>
        </form>
        <ul className="flex flex-col gap-1">
          {targets.map((x) => (
            <li
              key={x.value}
              className="flex items-center gap-2 rounded-control bg-surface-2 px-3 py-1.5 text-[13px]"
            >
              <Badge>{t(`apps.devices.kinds.${x.kind}`)}</Badge>
              <span className="min-w-0 flex-1 truncate font-mono" data-sensitive>
                {x.value}
              </span>
              {x.label && <span className="text-xs text-fg-3">{x.label}</span>}
              <button
                type="button"
                aria-label={t('common.delete')}
                onClick={() => useOwnTargets.getState().remove(x.value)}
                className="text-fg-3 hover:text-danger"
              >
                <Trash2 className="size-3.5" />
              </button>
            </li>
          ))}
          {targets.length === 0 && (
            <li className="text-xs text-fg-3">{t('apps.devices.ownEmpty')}</li>
          )}
        </ul>
        <label className="flex items-center gap-2 text-[13px]">
          <Select
            value={warn ? 'on' : 'off'}
            onChange={(e) => useOwnTargets.getState().setWarn(e.target.value === 'on')}
            aria-label={t('apps.devices.warn')}
            className="w-24"
          >
            <option value="on">{t('common.yes')}</option>
            <option value="off">{t('common.no')}</option>
          </Select>
          {t('apps.devices.warn')}
        </label>
        <p className="text-xs text-fg-3">{t('apps.devices.ownHint')}</p>
      </Section>

      <Section title={t('apps.devices.find')}>
        <div className="flex flex-wrap gap-4 text-[13px]">
          <ExtLink href="https://www.icloud.com/find">Apple „Wo ist?“</ExtLink>
          <ExtLink href="https://www.google.com/android/find">Google „Mein Gerät finden“</ExtLink>
          <ExtLink href="https://login.tailscale.com/admin/machines">Tailscale Admin</ExtLink>
        </div>
        <p className="text-xs text-fg-3">{t('apps.devices.findHint')}</p>
      </Section>
    </div>
  )
}
