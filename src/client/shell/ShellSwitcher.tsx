import { LayoutDashboard, MessageSquare, Monitor, PanelLeft } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/client/lib/cn'
import { SHELL_MODES, useShell, type ShellMode } from '@/client/os/shell'

const ICONS: Record<ShellMode, typeof Monitor> = {
  desktop: Monitor,
  control: LayoutDashboard,
  hybrid: PanelLeft,
  chat: MessageSquare,
}

export function ShellSwitcher() {
  const { t } = useTranslation()
  const mode = useShell((s) => s.mode)
  const setMode = useShell((s) => s.setMode)
  return (
    <div
      role="radiogroup"
      aria-label={t('shell.modes.label')}
      className="ml-1 flex items-center rounded-control border border-line-subtle bg-surface-2 p-px"
    >
      {SHELL_MODES.map((m) => {
        const Icon = ICONS[m]
        return (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={mode === m}
            title={t(`shell.modes.${m}`)}
            aria-label={t(`shell.modes.${m}`)}
            data-testid={`shell-${m}`}
            onClick={() => setMode(m)}
            className={cn(
              'grid h-5 w-6 place-items-center rounded-[5px]',
              mode === m ? 'bg-accent text-on-accent' : 'text-fg-3 hover:text-fg',
            )}
          >
            <Icon className="size-3.5" />
          </button>
        )
      })}
    </div>
  )
}
