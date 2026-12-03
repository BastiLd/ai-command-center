import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '@/client/lib/api'
import { APP_VERSION, EDITION } from '@/client/lib/edition'
import type { HealthResponse, SystemInfoResponse } from '@/shared/api'

type Backend =
  | { state: 'none' }
  | { state: 'loading' }
  | { state: 'down' }
  | { state: 'ok'; health: HealthResponse; info: SystemInfoResponse }

export default function AboutWindow() {
  const { t } = useTranslation()
  const [backend, setBackend] = useState<Backend>(
    EDITION === 'lite' ? { state: 'none' } : { state: 'loading' },
  )

  useEffect(() => {
    if (EDITION === 'lite') return
    let cancelled = false
    Promise.all([api<HealthResponse>('/health'), api<SystemInfoResponse>('/system/info')])
      .then(([health, info]) => !cancelled && setBackend({ state: 'ok', health, info }))
      .catch(() => !cancelled && setBackend({ state: 'down' }))
    return () => {
      cancelled = true
    }
  }, [])

  const rows: [string, string][] = [
    [t('apps.about.version'), APP_VERSION],
    [t('apps.about.edition'), t(`common.edition.${EDITION}`)],
    [
      t('apps.about.backend'),
      backend.state === 'none'
        ? t('apps.about.backendNone')
        : backend.state === 'loading'
          ? t('common.loading')
          : backend.state === 'down'
            ? t('apps.about.backendDown')
            : `${t('apps.about.backendOk')} · v${backend.health.version}`,
    ],
  ]
  if (backend.state === 'ok') {
    rows.push(
      [t('apps.about.node'), backend.info.node],
      [t('apps.about.platform'), backend.info.platform],
      [t('apps.about.uptime'), formatUptime(backend.info.uptimeSec)],
    )
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <div>
        <h2 className="text-lg font-semibold tracking-[-0.01em]">{t('app.name')}</h2>
        <p className="text-[13px] text-fg-2">{t('app.tagline')}</p>
      </div>
      <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1.5 text-[13px]">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-fg-3">{k}</dt>
            <dd className="font-mono tnum text-fg" data-testid={`about-${k}`}>
              {v}
            </dd>
          </div>
        ))}
      </dl>
      {EDITION === 'lite' && <p className="text-[13px] text-fg-3">{t('apps.about.liteNote')}</p>}
    </div>
  )
}

function formatUptime(sec: number): string {
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = Math.floor(sec % 60)
  return h > 0 ? `${h}h ${m}m` : m > 0 ? `${m}m ${s}s` : `${s}s`
}
