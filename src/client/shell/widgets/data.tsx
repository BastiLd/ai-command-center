import { Activity, Bell, Gauge, Laptop } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { indicatorTone, type StatusPage } from '@/client/apps/status/StatusWindow'
import { api } from '@/client/lib/api'
import { EDITION } from '@/client/lib/edition'
import { registerWidget, type WidgetSize } from '@/client/os/widgets'
import { useWindows } from '@/client/os/windows'
import { Badge } from '@/client/ui'
import { WidgetFrame } from './core'

function usePoll<T>(path: string, ms: number) {
  const [data, setData] = useState<T | null>(null)
  useEffect(() => {
    if (EDITION === 'lite') return
    let alive = true
    const tick = () =>
      api<T>(path).then(
        (d) => alive && setData(d),
        () => {},
      )
    tick()
    const id = setInterval(tick, ms)
    return () => {
      alive = false
      clearInterval(id)
    }
  }, [path, ms])
  return data
}

function StatusPagesWidget({ size }: { size: WidgetSize }) {
  const { t } = useTranslation()
  const pages = usePoll<StatusPage[]>('/status/pages', 5 * 60_000)
  return (
    <WidgetFrame
      title={t('widgets.statusPages')}
      icon={Activity}
      onClick={() => useWindows.getState().open('status')}
    >
      <ul className="flex flex-col gap-1 text-xs">
        {(pages ?? []).slice(0, size === '2x2' ? 6 : 3).map((p) => (
          <li key={p.id} className="flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate">{p.name}</span>
            <Badge tone={indicatorTone(p.indicator)}>
              {t(`apps.status.indicators.${p.indicator}`, { defaultValue: p.indicator })}
            </Badge>
          </li>
        ))}
        {!pages && <li className="text-fg-3">…</li>}
      </ul>
    </WidgetFrame>
  )
}

function DevicesWidget() {
  const { t } = useTranslation()
  const d = usePoll<{ demo: boolean; devices: { id: string; name: string; online: boolean }[] }>(
    '/devices',
    2 * 60_000,
  )
  const online = d?.devices.filter((x) => x.online).length ?? 0
  return (
    <WidgetFrame
      title={t('widgets.devices')}
      icon={Laptop}
      onClick={() => useWindows.getState().open('devices')}
    >
      {d && (
        <p className="text-xl font-semibold tnum">
          {online}
          <span className="text-sm text-fg-3"> / {d.devices.length}</span>{' '}
          {d.demo && <Badge tone="info">Demo</Badge>}
        </p>
      )}
      <ul className="mt-1 flex flex-col gap-0.5 text-xs">
        {d?.devices.slice(0, 4).map((x) => (
          <li key={x.id} className="flex items-center gap-2">
            <span className={`size-1.5 rounded-full ${x.online ? 'bg-success' : 'bg-fg-3'}`} />
            <span className="truncate" data-sensitive>
              {x.name}
            </span>
          </li>
        ))}
      </ul>
    </WidgetFrame>
  )
}

function AlertsWidget() {
  const { t } = useTranslation()
  const a = usePoll<{ items: { id: number; title: string; level: string }[]; unread: number }>(
    '/alerts',
    60_000,
  )
  return (
    <WidgetFrame
      title={t('widgets.alerts')}
      icon={Bell}
      onClick={() => useWindows.getState().open('alerts')}
    >
      {a ? (
        a.items[0] ? (
          <p className="text-xs">
            <Badge tone={a.unread ? 'warning' : 'neutral'}>{a.unread}</Badge>{' '}
            <span className="text-fg-2" data-sensitive>
              {a.items[0].title}
            </span>
          </p>
        ) : (
          <p className="text-xs text-fg-3">{t('apps.alerts.empty')}</p>
        )
      ) : (
        <p className="text-xs text-fg-3">…</p>
      )}
    </WidgetFrame>
  )
}

function SpeedWidget() {
  const { t } = useTranslation()
  const n = usePoll<{ online: boolean; latencyMs: number | null }>('/status/internet', 2 * 60_000)
  return (
    <WidgetFrame
      title={t('widgets.internet')}
      icon={Gauge}
      onClick={() => useWindows.getState().open('status')}
    >
      {n ? (
        <>
          <Badge tone={n.online ? 'success' : 'danger'}>
            {n.online ? t('widgets.online') : t('widgets.offline')}
          </Badge>
          <p className="mt-1 text-lg font-semibold tnum">
            {n.latencyMs ?? '–'}
            <span className="text-xs text-fg-3"> ms</span>
          </p>
        </>
      ) : (
        <p className="text-xs text-fg-3">…</p>
      )}
    </WidgetFrame>
  )
}

registerWidget({
  id: 'status-pages',
  titleKey: 'widgets.statusPages',
  defaultSize: '2x2',
  editions: ['full'],
  Component: StatusPagesWidget,
})
registerWidget({
  id: 'devices',
  titleKey: 'widgets.devices',
  defaultSize: '2x2',
  editions: ['full'],
  Component: DevicesWidget,
})
registerWidget({
  id: 'alerts',
  titleKey: 'widgets.alerts',
  defaultSize: '2x1',
  editions: ['full'],
  Component: AlertsWidget,
})
registerWidget({
  id: 'speed',
  titleKey: 'widgets.internet',
  defaultSize: '1x1',
  editions: ['full'],
  Component: SpeedWidget,
})
