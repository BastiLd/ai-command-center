import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AppWindowProps } from '@/client/registry/types'
import { ExtLink } from '@/client/tools/components'
import { Input, KV, Section } from '@/client/ui'
import { compass, sunPosition, sunTimes } from '@/shared/sun'

const CHECK_KEY = 'acc.geoChecklist.v1'
const CHECKLIST = [
  'signs',
  'language',
  'driving',
  'roadMarkings',
  'plates',
  'vegetation',
  'architecture',
  'poles',
  'terrain',
  'sun',
  'weather',
  'landmarks',
  'mapMatch',
  'imageSearch',
  'verify',
]

const toLocalInput = (d: Date) =>
  new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)

export default function GeoWindow({ initialInput }: AppWindowProps) {
  const { t, i18n } = useTranslation()
  const [pos, setPos] = useState(initialInput ?? '48.2082,16.3738')
  const [when, setWhen] = useState(toLocalInput(new Date()))
  const [height, setHeight] = useState(1.8)
  const [checked, setChecked] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem(CHECK_KEY) ?? '{}') as Record<string, boolean>
    } catch {
      return {}
    }
  })
  useEffect(() => localStorage.setItem(CHECK_KEY, JSON.stringify(checked)), [checked])

  const [lat, lon] = pos.split(',').map((x) => Number(x.trim())) as [number, number]
  const date = new Date(when)
  const valid = Number.isFinite(lat) && Number.isFinite(lon) && !Number.isNaN(date.valueOf())
  const p = valid ? sunPosition(date, lat, lon) : null
  const times = valid ? sunTimes(date, lat, lon) : null
  const fmt = (d: Date | null) =>
    d ? d.toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' }) : '–'

  return (
    <div className="flex flex-col gap-5 p-4">
      <Section title={t('apps.geo.sun')}>
        <div className="flex flex-wrap gap-2">
          <Input
            value={pos}
            onChange={(e) => setPos(e.target.value)}
            aria-label={t('apps.geo.position')}
            placeholder="lat,lon"
            className="w-48 font-mono"
          />
          <Input
            type="datetime-local"
            value={when}
            onChange={(e) => setWhen(e.target.value)}
            aria-label={t('apps.geo.time')}
          />
          <Input
            type="number"
            step="0.1"
            min="0.1"
            value={height}
            onChange={(e) => setHeight(Number(e.target.value))}
            aria-label={t('apps.geo.objectHeight')}
            className="w-24"
          />
          <span className="self-center text-xs text-fg-3">{t('apps.geo.objectHeight')}</span>
        </div>
        {p && times && (
          <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
            <Compass az={p.azimuth} shadow={p.shadowAzimuth} up={p.altitude > 0} />
            <KV
              rows={[
                [t('apps.geo.azimuth'), `${p.azimuth.toFixed(1)}° (${compass(p.azimuth)})`],
                [t('apps.geo.altitude'), `${p.altitude.toFixed(1)}°`],
                [
                  t('apps.geo.shadowDir'),
                  `${p.shadowAzimuth.toFixed(1)}° (${compass(p.shadowAzimuth)})`,
                ],
                [
                  t('apps.geo.shadowLen'),
                  p.shadowRatio != null
                    ? `${(p.shadowRatio * height).toFixed(2)} m`
                    : t('apps.geo.night'),
                ],
                [t('apps.geo.sunrise'), fmt(times.rise)],
                [t('apps.geo.noon'), fmt(times.noon)],
                [t('apps.geo.sunset'), fmt(times.set)],
              ]}
            />
          </div>
        )}
        {valid && (
          <div className="flex flex-wrap gap-3 text-[13px]">
            <ExtLink
              href={`https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=15/${lat}/${lon}`}
            >
              OpenStreetMap
            </ExtLink>
            <ExtLink href={`https://www.suncalc.org/#/${lat},${lon},15/null/null/null/null`}>
              SunCalc.org
            </ExtLink>
          </div>
        )}
        <p className="text-xs text-fg-3">{t('apps.geo.sunNote')}</p>
      </Section>

      <Section
        title={t('apps.geo.checklist')}
        actions={
          <button
            type="button"
            className="text-xs text-fg-3 hover:text-fg"
            onClick={() => setChecked({})}
          >
            {t('common.reset')}
          </button>
        }
      >
        <ul className="grid gap-1 sm:grid-cols-2">
          {CHECKLIST.map((k) => (
            <li key={k}>
              <label className="flex cursor-pointer items-start gap-2 rounded-control px-2 py-1 text-[13px] hover:bg-surface-2">
                <input
                  type="checkbox"
                  checked={!!checked[k]}
                  onChange={(e) => setChecked((c) => ({ ...c, [k]: e.target.checked }))}
                  className="mt-0.5 accent-[var(--accent)]"
                />
                <span>
                  <span className={checked[k] ? 'text-fg-3 line-through' : ''}>
                    {t(`apps.geo.steps.${k}`)}
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>
        <p className="text-xs text-fg-3">{t('apps.geo.ethics')}</p>
      </Section>
    </div>
  )
}

function Compass({ az, shadow, up }: { az: number; shadow: number; up: boolean }) {
  const c = 80
  const pt = (deg: number, r: number) =>
    [c + Math.sin((deg * Math.PI) / 180) * r, c - Math.cos((deg * Math.PI) / 180) * r] as const
  const [sx, sy] = pt(az, 62)
  const [hx, hy] = pt(shadow, 50)
  return (
    <svg viewBox="0 0 160 160" className="size-40" role="img" aria-label="Compass">
      <circle cx={c} cy={c} r={70} fill="var(--surface-2)" stroke="var(--border-default)" />
      {['N', 'O', 'S', 'W'].map((l, i) => {
        const [x, y] = pt(i * 90, 58)
        return (
          <text
            key={l}
            x={x}
            y={y + 3}
            fontSize="10"
            textAnchor="middle"
            fill="var(--text-tertiary)"
          >
            {l}
          </text>
        )
      })}
      {up && (
        <line
          x1={c}
          y1={c}
          x2={hx}
          y2={hy}
          stroke="var(--text-secondary)"
          strokeWidth="4"
          strokeLinecap="round"
        />
      )}
      <circle cx={sx} cy={sy} r={7} fill={up ? 'var(--warning)' : 'var(--text-tertiary)'} />
      <circle cx={c} cy={c} r={3} fill="var(--text-primary)" />
    </svg>
  )
}
