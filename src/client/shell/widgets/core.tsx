import {
  Bot,
  Clock3,
  KeyRound,
  LayoutGrid,
  Moon,
  PanelsTopLeft,
  Search,
  Server,
  ShieldAlert,
  Sparkles,
  Sun,
} from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '@/client/lib/api'
import { cn } from '@/client/lib/cn'
import { EDITION } from '@/client/lib/edition'
import { useSettings } from '@/client/os/settings'
import { registerWidget, type WidgetSize } from '@/client/os/widgets'
import { useWindows } from '@/client/os/windows'
import { getApp } from '@/client/registry'
import { fetchProviderStatus, runTool } from '@/client/tools/run'
import { Badge, Input } from '@/client/ui'
import { useDock } from '../Dock'

export function WidgetFrame({
  title,
  icon: Icon,
  children,
  onClick,
}: {
  title: string
  icon: typeof Clock3
  children: ReactNode
  onClick?: () => void
}) {
  return (
    <div
      className={cn(
        'flex h-full flex-col gap-1.5 overflow-hidden p-3',
        onClick && 'cursor-pointer',
      )}
      onClick={onClick}
    >
      <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-wide text-fg-3 uppercase">
        <Icon className="size-3.5" aria-hidden /> <span className="truncate">{title}</span>
      </div>
      <div className="min-h-0 flex-1">{children}</div>
    </div>
  )
}

function useNow(ms: number) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), ms)
    return () => clearInterval(id)
  }, [ms])
  return now
}

function ClockWidget() {
  const { t, i18n } = useTranslation()
  const now = useNow(10_000)
  return (
    <WidgetFrame title={t('widgets.clock')} icon={Clock3}>
      <p className="text-2xl font-semibold tracking-[-0.02em] tnum">
        {now.toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' })}
      </p>
      <p className="text-xs text-fg-2">
        {now.toLocaleDateString(i18n.language, { weekday: 'long', day: 'numeric', month: 'long' })}
      </p>
    </WidgetFrame>
  )
}

function ServerWidget() {
  const { t } = useTranslation()
  const [ok, setOk] = useState<boolean | null>(EDITION === 'lite' ? null : null)
  useEffect(() => {
    if (EDITION === 'lite') return
    let alive = true
    const check = () =>
      api('/health').then(
        () => alive && setOk(true),
        () => alive && setOk(false),
      )
    check()
    const id = setInterval(check, 30_000)
    return () => {
      alive = false
      clearInterval(id)
    }
  }, [])
  return (
    <WidgetFrame title={t('widgets.server')} icon={Server}>
      {EDITION === 'lite' ? (
        <Badge>{t('common.edition.lite')}</Badge>
      ) : ok == null ? (
        <span className="text-xs text-fg-3">…</span>
      ) : (
        <Badge tone={ok ? 'success' : 'danger'}>
          {ok ? t('widgets.online') : t('widgets.offline')}
        </Badge>
      )}
    </WidgetFrame>
  )
}

function QuickLookupWidget() {
  const { t } = useTranslation()
  const [v, setV] = useState('')
  return (
    <WidgetFrame title={t('widgets.quickLookup')} icon={Search}>
      <form
        onSubmit={(e) => (
          e.preventDefault(),
          v.trim() && useWindows.getState().open('lookup', { initialInput: v.trim() }),
          setV('')
        )}
      >
        <Input
          value={v}
          onChange={(e) => setV(e.target.value)}
          placeholder={t('widgets.quickLookupPh')}
          aria-label={t('widgets.quickLookup')}
          className="w-full font-mono"
          onClick={(e) => e.stopPropagation()}
        />
      </form>
    </WidgetFrame>
  )
}

function AiWidget() {
  const { t } = useTranslation()
  const [v, setV] = useState('')
  if (EDITION === 'lite')
    return (
      <WidgetFrame title={t('widgets.ai')} icon={Bot}>
        <p className="text-xs text-fg-3">{t('widgets.aiLite')}</p>
      </WidgetFrame>
    )
  return (
    <WidgetFrame title={t('widgets.ai')} icon={Bot}>
      <form
        onSubmit={(e) => (
          e.preventDefault(),
          v.trim() && useWindows.getState().open('ai-chat', { initialInput: v.trim() }),
          setV('')
        )}
      >
        <Input
          value={v}
          onChange={(e) => setV(e.target.value)}
          placeholder={t('widgets.aiPh')}
          aria-label={t('widgets.ai')}
          className="w-full"
        />
      </form>
    </WidgetFrame>
  )
}

function Toggle({
  on,
  label,
  icon: Icon,
  onClick,
}: {
  on: boolean
  label: string
  icon: typeof Sun
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      title={label}
      className={cn(
        'flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-tile p-2 text-[11px] transition-colors duration-(--dur-2)',
        on ? 'bg-accent text-on-accent' : 'bg-surface-3 text-fg-2 hover:text-fg',
      )}
    >
      <Icon className="size-4" />
      <span className="w-full truncate text-center">{label}</span>
    </button>
  )
}

function TogglesWidget() {
  const { t } = useTranslation()
  const theme = useSettings((s) => s.theme)
  const motion = useSettings((s) => s.motion)
  const presentation = useSettings((s) => s.presentation)
  const tiling = useWindows((s) => s.workspaces[s.active]?.tiling ?? false)
  const s = useSettings.getState()
  return (
    <div className="flex h-full gap-1.5 p-2">
      <Toggle
        on={theme === 'daylight'}
        label={t('widgets.light')}
        icon={theme === 'daylight' ? Sun : Moon}
        onClick={() => s.setTheme(theme === 'daylight' ? 'graphite' : 'daylight')}
      />
      <Toggle
        on={motion !== 'off'}
        label={t('widgets.motion')}
        icon={Sparkles}
        onClick={() => s.setMotion(motion === 'off' ? 'subtle' : 'off')}
      />
      <Toggle
        on={tiling}
        label={t('widgets.tiling')}
        icon={PanelsTopLeft}
        onClick={() => useWindows.getState().toggleTiling()}
      />
      <Toggle
        on={presentation}
        label={t('widgets.presentation')}
        icon={ShieldAlert}
        onClick={() => s.setPresentation(!presentation)}
      />
    </div>
  )
}

function KeysWidget() {
  const { t } = useTranslation()
  const [n, setN] = useState<number | null>(null)
  useEffect(() => {
    if (EDITION === 'full')
      fetchProviderStatus().then(
        (s) => setN(s.filter((x) => x.hasKey).length),
        () => setN(null),
      )
  }, [])
  return (
    <WidgetFrame
      title={t('widgets.keys')}
      icon={KeyRound}
      onClick={() => EDITION === 'full' && useWindows.getState().open('keys')}
    >
      <p className="text-2xl font-semibold tnum">{n ?? '–'}</p>
      <p className="text-xs text-fg-2">{t('widgets.keysConfigured')}</p>
    </WidgetFrame>
  )
}

function KevWidget({ size }: { size: WidgetSize }) {
  const { t } = useTranslation()
  const [items, setItems] = useState<
    { cveID: string; vendorProject: string; product: string; dateAdded: string }[] | null
  >(null)
  useEffect(() => {
    if (EDITION === 'full')
      runTool<{ items: NonNullable<typeof items> }>('kev', 'recent', 'recent', { days: 14 }).then(
        (r) => setItems(r.data.items),
        () => setItems([]),
      )
  }, [])
  return (
    <WidgetFrame
      title={t('widgets.kev')}
      icon={ShieldAlert}
      onClick={() => useWindows.getState().open('cve')}
    >
      {EDITION === 'lite' ? (
        <p className="text-xs text-fg-3">{t('tools.needsBackend')}</p>
      ) : !items ? (
        <p className="text-xs text-fg-3">…</p>
      ) : (
        <ul className="flex flex-col gap-1 text-xs">
          {items.slice(0, size === '2x2' ? 6 : 2).map((k) => (
            <li key={k.cveID} className="flex gap-2">
              <span className="font-mono text-accent-text">{k.cveID}</span>
              <span className="truncate text-fg-2">
                {k.vendorProject} {k.product}
              </span>
            </li>
          ))}
          {items.length === 0 && <li className="text-fg-3">–</li>}
        </ul>
      )}
    </WidgetFrame>
  )
}

function AppsWidget() {
  const { t } = useTranslation()
  const pinned = useDock((s) => s.pinned)
  const apps = pinned.map(getApp).filter((a) => a && a.editions.includes(EDITION))
  return (
    <WidgetFrame title={t('widgets.apps')} icon={LayoutGrid}>
      <div className="grid grid-cols-4 gap-1.5">
        {apps.slice(0, 8).map((a) => {
          const Icon = a!.icon
          return (
            <button
              key={a!.id}
              type="button"
              onClick={() => useWindows.getState().open(a!.id)}
              className="flex flex-col items-center gap-1 rounded-control p-1.5 text-[10px] text-fg-2 hover:bg-surface-3 hover:text-fg"
              title={t(a!.titleKey)}
            >
              <Icon className="size-5 text-accent-text" />
              <span className="w-full truncate text-center">{t(a!.titleKey)}</span>
            </button>
          )
        })}
      </div>
    </WidgetFrame>
  )
}

registerWidget({
  id: 'clock',
  titleKey: 'widgets.clock',
  defaultSize: '1x1',
  editions: ['full', 'lite'],
  Component: ClockWidget,
})
registerWidget({
  id: 'server',
  titleKey: 'widgets.server',
  defaultSize: '1x1',
  editions: ['full', 'lite'],
  Component: ServerWidget,
})
registerWidget({
  id: 'quick-lookup',
  titleKey: 'widgets.quickLookup',
  defaultSize: '2x1',
  editions: ['full', 'lite'],
  Component: QuickLookupWidget,
})
registerWidget({
  id: 'toggles',
  titleKey: 'widgets.toggles',
  defaultSize: '2x1',
  editions: ['full', 'lite'],
  Component: TogglesWidget,
})
registerWidget({
  id: 'ai',
  titleKey: 'widgets.ai',
  defaultSize: '2x1',
  editions: ['full'],
  Component: AiWidget,
})
registerWidget({
  id: 'keys',
  titleKey: 'widgets.keys',
  defaultSize: '1x1',
  editions: ['full'],
  Component: KeysWidget,
})
registerWidget({
  id: 'kev',
  titleKey: 'widgets.kev',
  defaultSize: '2x2',
  editions: ['full'],
  Component: KevWidget,
})
registerWidget({
  id: 'apps',
  titleKey: 'widgets.apps',
  defaultSize: '2x2',
  editions: ['full', 'lite'],
  Component: AppsWidget,
})
