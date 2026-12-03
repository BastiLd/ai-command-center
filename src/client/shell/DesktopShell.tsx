import { useTranslation } from 'react-i18next'
import { EDITION } from '@/client/lib/edition'
import { useWindows } from '@/client/os/windows'
import { appsForEdition } from '@/client/registry'
import { Window } from './Window'

export function DesktopShell() {
  const { t } = useTranslation()
  const windows = useWindows((s) => s.windows)
  const focusOrder = useWindows((s) => s.focusOrder)
  const open = useWindows((s) => s.open)
  const apps = appsForEdition(EDITION)
  const activeId = focusOrder.at(-1)

  return (
    <main className="relative min-h-0 flex-1" aria-label={t('shell.desktop.label')}>
      <nav
        aria-label={t('shell.desktop.apps')}
        className="chrome-ui absolute top-3 left-3 z-0 flex flex-col gap-1"
      >
        {apps.map((app) => {
          const Icon = app.icon
          return (
            <button
              key={app.id}
              type="button"
              data-testid={`launch-${app.id}`}
              onClick={() => open(app.id)}
              title={t(app.descriptionKey)}
              className="group flex w-22 flex-col items-center gap-1.5 rounded-tile p-2 text-center text-xs text-fg-2 hover:bg-surface-glass hover:text-fg focus-visible:bg-surface-glass"
            >
              <span className="grid size-11 place-items-center rounded-tile border border-line bg-surface-2 shadow-window transition-transform duration-(--dur-2) ease-(--ease-out) group-hover:-translate-y-0.5">
                <Icon className="size-5 text-accent-text" aria-hidden />
              </span>
              <span className="leading-tight">{t(app.titleKey)}</span>
            </button>
          )
        })}
      </nav>

      {windows.length === 0 && (
        <p className="pointer-events-none absolute inset-x-0 bottom-6 text-center text-[13px] text-fg-3">
          {t('shell.desktop.empty')}
        </p>
      )}

      {windows.map((w) => (
        <Window key={w.id} win={w} z={10 + focusOrder.indexOf(w.id)} active={w.id === activeId} />
      ))}
    </main>
  )
}
