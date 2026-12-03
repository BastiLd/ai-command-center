import { Languages, Palette, PanelsTopLeft, Search, Settings2 } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/client/lib/cn'
import { EDITION } from '@/client/lib/edition'
import { useSettings } from '@/client/os/settings'
import { formatCombo, useShortcuts } from '@/client/os/shortcuts'
import { WORKSPACE_COUNT, useWindows } from '@/client/os/windows'
import { THEME_IDS } from '@/client/theme'
import { usePalette } from './CommandPalette'

/** Extra controls other phases plug into the top bar (shell switcher, presentation, user …). */
export interface TopBarSlots {
  left?: ReactNode
  right?: ReactNode
}

export function TopBar({ slots }: { slots?: TopBarSlots }) {
  const { t, i18n } = useTranslation()
  const theme = useSettings((s) => s.theme)
  const locale = useSettings((s) => s.locale)
  const setTheme = useSettings((s) => s.setTheme)
  const setLocale = useSettings((s) => s.setLocale)
  const active = useWindows((s) => s.active)
  const windows = useWindows((s) => s.windows)
  const tiling = useWindows((s) => s.workspaces[s.active]?.tiling ?? false)
  const paletteCombo = useShortcuts((s) => s.bindings.palette)
  const togglePalette = usePalette((s) => s.toggle)
  const now = useClock()

  const nextTheme = (e: React.MouseEvent) => {
    const i = THEME_IDS.indexOf(theme)
    const next = THEME_IDS[(i + 1) % THEME_IDS.length] ?? THEME_IDS[0]!
    setTheme(next, { x: e.clientX, y: e.clientY })
  }

  return (
    <header
      className="chrome-ui glass relative z-[6000] flex h-(--topbar-h) flex-none items-center gap-2 border-b border-line-subtle px-2 text-[13px] sm:px-3"
      style={{ paddingTop: 'env(safe-area-inset-top)', boxSizing: 'content-box' }}
    >
      <div className="flex min-w-0 items-center gap-2">
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="size-4.5" />
        <span className="hidden font-medium tracking-[-0.01em] sm:inline">{t('app.name')}</span>
        <span
          className="rounded-full border border-line px-1.5 py-px text-[11px] text-fg-2"
          data-testid="edition-badge"
        >
          {t(`common.edition.${EDITION}`)}
        </span>
        {slots?.left}
      </div>

      <div
        role="tablist"
        aria-label={t('shell.topbar.workspaces')}
        className="ml-2 hidden items-center gap-0.5 sm:flex"
      >
        {Array.from({ length: WORKSPACE_COUNT }, (_, n) => {
          const count = windows.filter((w) => w.workspace === n).length
          return (
            <button
              key={n}
              type="button"
              role="tab"
              aria-selected={n === active}
              title={t('shell.desktop.workspace', { n: n + 1 })}
              data-testid={`workspace-${n + 1}`}
              onClick={() => useWindows.getState().setWorkspace(n)}
              className={cn(
                'grid h-5 min-w-5 place-items-center rounded-[5px] px-1 font-mono text-[11px] tnum',
                n === active
                  ? 'bg-accent text-on-accent'
                  : count > 0
                    ? 'bg-surface-3 text-fg-2 hover:text-fg'
                    : 'text-fg-3 hover:bg-surface-3 hover:text-fg',
              )}
            >
              {n + 1}
            </button>
          )
        })}
        <IconButton
          label={t(tiling ? 'commands.workspace.tilingOff' : 'commands.workspace.tilingOn')}
          onClick={() => useWindows.getState().toggleTiling()}
          testId="toggle-tiling"
          pressed={tiling}
        >
          <PanelsTopLeft className="size-4" />
        </IconButton>
      </div>

      <button
        type="button"
        onClick={togglePalette}
        data-testid="open-palette"
        className="mx-auto flex h-6 min-w-0 items-center gap-2 rounded-control border border-line-subtle bg-surface-2 px-2 text-fg-3 hover:border-line hover:text-fg-2 sm:w-72"
      >
        <Search className="size-3.5 flex-none" aria-hidden />
        <span className="hidden truncate sm:inline">{t('shell.palette.placeholder')}</span>
        <kbd className="ml-auto hidden text-[11px] sm:inline">{formatCombo(paletteCombo)}</kbd>
      </button>

      <div className="flex items-center gap-0.5">
        {slots?.right}
        <IconButton label={t('shell.topbar.nextTheme')} onClick={nextTheme} testId="next-theme">
          <Palette className="size-4" />
        </IconButton>
        <IconButton
          label={t('shell.topbar.language')}
          onClick={() => setLocale(locale === 'de' ? 'en' : 'de')}
          testId="toggle-language"
        >
          <Languages className="size-4" />
          <span className="ml-1 text-[11px] font-medium uppercase">{locale}</span>
        </IconButton>
        <IconButton
          label={t('shell.topbar.openSettings')}
          onClick={() => useWindows.getState().open('settings')}
        >
          <Settings2 className="size-4" />
        </IconButton>
        <time
          className="ml-1.5 hidden font-mono text-xs text-fg-2 tnum sm:inline"
          dateTime={now.toISOString()}
        >
          {new Intl.DateTimeFormat(i18n.language, {
            weekday: 'short',
            hour: '2-digit',
            minute: '2-digit',
          }).format(now)}
        </time>
      </div>
    </header>
  )
}

export function IconButton({
  label,
  onClick,
  children,
  testId,
  pressed,
}: {
  label: string
  onClick: (e: React.MouseEvent) => void
  children: ReactNode
  testId?: string
  pressed?: boolean
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
      data-testid={testId}
      className={cn(
        'inline-flex h-6 items-center rounded-control px-1.5 transition-colors duration-(--dur-1) hover:bg-surface-3 hover:text-fg',
        pressed ? 'text-accent-text' : 'text-fg-2',
      )}
    >
      {children}
    </button>
  )
}

function useClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15_000)
    return () => clearInterval(id)
  }, [])
  return now
}
