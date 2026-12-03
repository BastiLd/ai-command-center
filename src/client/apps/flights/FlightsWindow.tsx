import { Pause, Play } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AppWindowProps } from '@/client/registry/types'
import { ExtLink } from '@/client/tools/components'
import { runTool } from '@/client/tools/run'
import { Badge, Button, ErrorBox, Input } from '@/client/ui'

interface Aircraft {
  hex: string
  flight: string | null
  reg: string | null
  type: string | null
  alt: number | string | null
  speed: number | null
  track: number | null
  lat: number | null
  lon: number | null
  squawk: string | null
  dist: number | null
}

const KEY = 'acc.flights.v1'
const EMERGENCY = new Set(['7500', '7600', '7700'])

export default function FlightsWindow({ initialInput }: AppWindowProps) {
  const { t } = useTranslation()
  const saved = (() => {
    try {
      return JSON.parse(localStorage.getItem(KEY) ?? 'null') as { pos: string; dist: number } | null
    } catch {
      return null
    }
  })()
  const [pos, setPos] = useState(initialInput ?? saved?.pos ?? '48.2082,16.3738')
  const [dist, setDist] = useState(saved?.dist ?? 25)
  const [live, setLive] = useState(true)
  const [data, setData] = useState<Aircraft[]>([])
  const [error, setError] = useState<string | null>(null)
  const [updated, setUpdated] = useState<Date | null>(null)
  const [lat, lon] = pos.split(',').map((x) => Number(x.trim())) as [number, number]
  const valid =
    Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180

  useEffect(() => {
    if (!valid) return
    localStorage.setItem(KEY, JSON.stringify({ pos, dist }))
    let cancelled = false
    const tick = async () => {
      try {
        const r = await runTool<{ aircraft: Aircraft[] }>('adsblol', 'area', `${lat},${lon}`, {
          dist,
        })
        if (!cancelled) {
          setData(r.data.aircraft.sort((a, b) => (a.dist ?? 999) - (b.dist ?? 999)))
          setUpdated(new Date())
          setError(null)
        }
      } catch (e) {
        if (!cancelled) setError((e as Error).message)
      }
    }
    void tick()
    if (!live) return () => void (cancelled = true)
    const id = setInterval(tick, 15_000)
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [lat, lon, dist, live, valid, pos])

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-none flex-wrap items-center gap-2 border-b border-line-subtle p-3">
        <Input
          value={pos}
          onChange={(e) => setPos(e.target.value)}
          aria-label={t('apps.flights.position')}
          placeholder="lat,lon"
          className="w-48 font-mono"
        />
        <Input
          type="number"
          min={1}
          max={250}
          value={dist}
          onChange={(e) => setDist(Number(e.target.value))}
          aria-label={t('apps.flights.radius')}
          className="w-20"
        />
        <span className="text-xs text-fg-3">NM</span>
        <Button size="sm" variant="ghost" onClick={() => setLive((l) => !l)}>
          {live ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}{' '}
          {live ? t('apps.flights.pause') : t('apps.flights.live')}
        </Button>
        <span className="ml-auto text-xs text-fg-3 tnum">
          {updated ? t('apps.flights.updated', { time: updated.toLocaleTimeString() }) : ''}
        </span>
      </div>
      {error && (
        <div className="p-3">
          <ErrorBox>{error}</ErrorBox>
        </div>
      )}
      <div className="grid min-h-0 flex-1 gap-3 overflow-auto p-3 md:grid-cols-[minmax(0,320px)_1fr]">
        <Radar lat={lat} lon={lon} dist={dist} aircraft={data} />
        <table className="w-full self-start text-left text-[13px]">
          <thead className="text-xs text-fg-3">
            <tr>
              <th className="py-1 pr-2 font-medium">{t('apps.flights.flight')}</th>
              <th className="py-1 pr-2 font-medium">{t('apps.flights.type')}</th>
              <th className="py-1 pr-2 font-medium">{t('apps.flights.alt')}</th>
              <th className="py-1 pr-2 font-medium">kt</th>
              <th className="py-1 pr-2 font-medium">NM</th>
              <th className="py-1 font-medium" />
            </tr>
          </thead>
          <tbody className="font-mono tnum">
            {data.map((a) => (
              <tr key={a.hex} className="border-t border-line-subtle">
                <td className="py-1 pr-2">
                  {a.flight || a.reg || a.hex}
                  {a.squawk && EMERGENCY.has(a.squawk) && <Badge tone="danger">{a.squawk}</Badge>}
                </td>
                <td className="py-1 pr-2 text-fg-2">{a.type ?? '–'}</td>
                <td className="py-1 pr-2">
                  {typeof a.alt === 'number' ? a.alt.toLocaleString() : (a.alt ?? '–')}
                </td>
                <td className="py-1 pr-2">{a.speed != null ? Math.round(a.speed) : '–'}</td>
                <td className="py-1 pr-2">{a.dist != null ? a.dist.toFixed(1) : '–'}</td>
                <td className="py-1">
                  <ExtLink href={`https://adsb.lol/?icao=${a.hex}`}>↗</ExtLink>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="flex-none px-3 pb-2 text-[11px] text-fg-3">{t('terms.odbl')}</p>
    </div>
  )
}

function Radar({
  lat,
  lon,
  dist,
  aircraft,
}: {
  lat: number
  lon: number
  dist: number
  aircraft: Aircraft[]
}) {
  const size = 300
  const r = size / 2 - 10
  const nmPerDegLat = 60
  const nmPerDegLon = 60 * Math.cos((lat * Math.PI) / 180)
  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="aspect-square w-full max-w-80 rounded-tile border border-line-subtle bg-surface-2"
      role="img"
      aria-label="Radar"
    >
      {[1, 0.66, 0.33].map((f) => (
        <circle
          key={f}
          cx={size / 2}
          cy={size / 2}
          r={r * f}
          fill="none"
          stroke="var(--border-default)"
        />
      ))}
      <line x1={size / 2} y1={10} x2={size / 2} y2={size - 10} stroke="var(--border-subtle)" />
      <line x1={10} y1={size / 2} x2={size - 10} y2={size / 2} stroke="var(--border-subtle)" />
      <text x={size / 2 + 4} y={18} fontSize="10" fill="var(--text-tertiary)">
        N
      </text>
      {aircraft.map((a) => {
        if (a.lat == null || a.lon == null) return null
        const dx = ((a.lon - lon) * nmPerDegLon) / dist
        const dy = ((a.lat - lat) * nmPerDegLat) / dist
        if (Math.hypot(dx, dy) > 1.02) return null
        const x = size / 2 + dx * r
        const y = size / 2 - dy * r
        const rot = a.track ?? 0
        return (
          <g key={a.hex} transform={`translate(${x} ${y}) rotate(${rot})`}>
            <path
              d="M0,-6 L4,5 L0,3 L-4,5 Z"
              fill={a.squawk && EMERGENCY.has(a.squawk) ? 'var(--danger)' : 'var(--accent)'}
            />
            <text
              x={6}
              y={3}
              fontSize="8"
              fill="var(--text-secondary)"
              transform={`rotate(${-rot})`}
            >
              {a.flight ?? ''}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
