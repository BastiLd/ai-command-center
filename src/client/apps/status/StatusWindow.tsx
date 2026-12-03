import { RotateCw } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '@/client/lib/api'
import { useOwnTargets } from '@/client/os/own-targets'
import { ExtLink } from '@/client/tools/components'
import { Badge, Button, Input, KV, Section } from '@/client/ui'

export interface StatusPage {
  id: string
  name: string
  indicator: string
  description: string
  incidents: { name: string; status: string }[]
  link: string
}
interface Internet {
  online: boolean
  latencyMs: number | null
}
interface Tls {
  host: string
  validTo: string
  daysLeft: number
  issuer: string
  authorized: boolean
}

export const indicatorTone = (i: string) =>
  (i === 'none'
    ? 'success'
    : i === 'minor' || i === 'maintenance'
      ? 'warning'
      : i === 'unknown'
        ? 'neutral'
        : 'danger') as 'success' | 'warning' | 'neutral' | 'danger'

const SPEED_KEY = 'acc.librespeed.v1'

export default function StatusWindow() {
  const { t, i18n } = useTranslation()
  const [pages, setPages] = useState<StatusPage[] | null>(null)
  const [net, setNet] = useState<Internet | null>(null)
  const [info, setInfo] = useState<{
    version: string
    node: string
    platform: string
    uptimeSec: number
  } | null>(null)
  const [tls, setTls] = useState<Record<string, Tls | string>>({})
  const [speedUrl, setSpeedUrl] = useState(
    () => localStorage.getItem(SPEED_KEY) ?? 'http://localhost:8421',
  )
  const targets = useOwnTargets((s) => s.targets)
  const load = useCallback(async () => {
    setNet(null)
    void api<Internet>('/status/internet').then(setNet)
    void api<StatusPage[]>('/status/pages').then(setPages)
    void api<NonNullable<typeof info>>('/system/info').then(setInfo)
  }, [])
  useEffect(() => {
    void Promise.resolve().then(load)
    if (!useOwnTargets.getState().loaded) void useOwnTargets.getState().load()
  }, [load])
  const domains = targets.filter((x) => x.kind === 'domain').map((x) => x.value)
  useEffect(() => {
    for (const d of domains) {
      if (tls[d]) continue
      api<Tls>('/status/tls', { method: 'POST', body: JSON.stringify({ host: d }) }).then(
        (r) => setTls((s) => ({ ...s, [d]: r })),
        (e: Error) => setTls((s) => ({ ...s, [d]: e.message })),
      )
    }
  }, [domains, tls])

  return (
    <div className="flex flex-col gap-5 p-4">
      <Section
        title={t('apps.status.internet')}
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
        <div className="flex flex-wrap items-center gap-2 text-[13px]">
          {net ? (
            <Badge tone={net.online ? 'success' : 'danger'}>
              {net.online ? t('apps.status.online') : t('apps.status.offline')}
            </Badge>
          ) : (
            <span className="text-fg-3">…</span>
          )}
          {net?.latencyMs != null && (
            <span className="tnum text-fg-2">
              {t('apps.status.latency', { ms: net.latencyMs })}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={speedUrl}
            onChange={(e) => (
              setSpeedUrl(e.target.value),
              localStorage.setItem(SPEED_KEY, e.target.value)
            )}
            aria-label="LibreSpeed URL"
            className="w-64 font-mono text-xs"
          />
          <ExtLink href={speedUrl}>{t('apps.status.speedtest')}</ExtLink>
        </div>
        <p className="text-xs text-fg-3">{t('apps.status.speedHint')}</p>
      </Section>

      {info && (
        <Section title={t('apps.status.server')}>
          <KV
            rows={[
              [t('apps.about.version'), info.version],
              ['Node.js', info.node],
              [t('apps.about.platform'), info.platform],
              [
                t('apps.about.uptime'),
                `${Math.floor(info.uptimeSec / 3600)} h ${Math.floor((info.uptimeSec % 3600) / 60)} min`,
              ],
            ]}
          />
        </Section>
      )}

      <Section title={t('apps.status.certs')}>
        {domains.length === 0 && <p className="text-xs text-fg-3">{t('apps.status.certsHint')}</p>}
        <ul className="flex flex-col gap-1 text-[13px]">
          {domains.map((d) => {
            const r = tls[d]
            return (
              <li key={d} className="flex items-center gap-2">
                <span className="min-w-0 flex-1 font-mono" data-sensitive>
                  {d}
                </span>
                {!r ? (
                  <span className="text-fg-3">…</span>
                ) : typeof r === 'string' ? (
                  <Badge tone="danger">{r}</Badge>
                ) : (
                  <>
                    <span className="text-xs text-fg-3">{r.issuer}</span>
                    <Badge
                      tone={r.daysLeft < 7 ? 'danger' : r.daysLeft < 21 ? 'warning' : 'success'}
                    >
                      {t('apps.status.daysLeft', { days: r.daysLeft })}
                    </Badge>
                    {!r.authorized && <Badge tone="danger">{t('apps.status.untrusted')}</Badge>}
                  </>
                )}
              </li>
            )
          })}
        </ul>
      </Section>

      <Section title={t('apps.status.pages')}>
        <ul className="grid gap-1.5 [grid-template-columns:repeat(auto-fill,minmax(220px,1fr))]">
          {pages?.map((p) => (
            <li
              key={p.id}
              className="flex flex-col gap-1 rounded-control border border-line-subtle bg-surface-2 px-3 py-2 text-[13px]"
            >
              <div className="flex items-center gap-2">
                <span className="font-medium">{p.name}</span>
                <Badge tone={indicatorTone(p.indicator)}>
                  {t(`apps.status.indicators.${p.indicator}`, { defaultValue: p.indicator })}
                </Badge>
              </div>
              {p.incidents.map((i) => (
                <span key={i.name} className="text-xs text-fg-2">
                  {i.name}
                </span>
              ))}
              <ExtLink href={p.link}>{t('common.open')}</ExtLink>
            </li>
          ))}
        </ul>
        <p className="text-xs text-fg-3">
          {t('apps.status.pagesHint', { time: new Date().toLocaleTimeString(i18n.language) })}
        </p>
      </Section>
    </div>
  )
}
