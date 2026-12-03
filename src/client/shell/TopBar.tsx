import { Languages, Palette, Settings2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { EDITION } from '@/client/lib/edition'
import { useSettings } from '@/client/os/settings'
import { useWindows } from '@/client/os/windows'
import { THEME_IDS } from '@/client/theme'

export function TopBar() {
  const { t, i18n } = useTranslation()
  const theme = useSettings((s) => s.theme)
  const locale = useSettings((s) => s.locale)
  const setTheme = useSettings((s) => s.setTheme)
  const setLocale = useSettings((s) => s.setLocale)
  const openApp = useWindows((s) => s.open)
  const now = useClock()

  const nextTheme = (e: React.MouseEvent) => {
    const i = THEME_IDS.indexOf(theme)
    const next = THEME_IDS[(i + 1) % THEME_IDS.length] ?? THEME_IDS[0]!
    setTheme(next, { x: e.clientX, y: e.clientY })
  }

  return (
    <header
      className="chrome-ui glass relative z-20 flex h-(--topbar-h) flex-none items-center gap-3 border-b border-line-subtle px-3 text-[13px]"
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      <div className="flex items-center gap-2">
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="size-4.5" />
        <span className="font-medium tracking-[-0.01em]">{t('app.name')}</span>
        <span
          className="rounded-full border border-line px-1.5 py-px text-[11px] text-fg-2"
          data-testid="edition-badge"
        >
          {t(`common.edition.${EDITION}`)}
        </span>
      </div>
      <div className="ml-auto flex items-center gap-0.5">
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
        <IconButton label={t('shell.topbar.openSettings')} onClick={() => openApp('settings')}>
          <Settings2 className="size-4" />
        </IconButton>
        <time className="ml-2 font-mono text-xs text-fg-2 tnum" dateTime={now.toISOString()}>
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

function IconButton({
  label,
  onClick,
  children,
  testId,
}: {
  label: string
  onClick: (e: React.MouseEvent) => void
  children: React.ReactNode
  testId?: string
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      data-testid={testId}
      className="inline-flex h-6 items-center rounded-control px-1.5 text-fg-2 transition-colors duration-(--dur-1) hover:bg-surface-3 hover:text-fg"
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
