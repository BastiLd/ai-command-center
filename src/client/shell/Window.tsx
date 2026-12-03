import { X } from 'lucide-react'
import { Component, Suspense, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/client/lib/cn'
import { getApp } from '@/client/registry'
import { useWindows, type WindowState } from '@/client/os/windows'

export function Window({ win, z, active }: { win: WindowState; z: number; active: boolean }) {
  const { t } = useTranslation()
  const close = useWindows((s) => s.close)
  const focus = useWindows((s) => s.focus)
  const app = getApp(win.appId)
  if (!app) return null
  const Icon = app.icon
  const AppWindow = app.Window
  const title = t(app.titleKey)

  return (
    <section
      role="dialog"
      aria-label={title}
      data-window={win.appId}
      onPointerDownCapture={() => focus(win.id)}
      style={{
        zIndex: z,
        ['--x' as string]: `${win.x}px`,
        ['--y' as string]: `${win.y}px`,
        ['--w' as string]: `${win.w}px`,
        ['--h' as string]: `${win.h}px`,
      }}
      className={cn(
        'acc-window-in absolute inset-2 flex flex-col overflow-hidden rounded-window border bg-surface-1 shadow-window',
        'sm:inset-auto sm:top-(--y) sm:left-(--x) sm:h-(--h) sm:max-h-[calc(100%-var(--y)-8px)] sm:w-(--w) sm:max-w-[calc(100%-var(--x)-8px)]',
        active ? 'border-line-strong' : 'border-line',
      )}
    >
      <header
        className={cn(
          'chrome-ui flex h-(--window-titlebar-h) flex-none items-center gap-2 border-b border-line-subtle bg-surface-2 pr-1 pl-3',
          !active && 'text-fg-2',
        )}
      >
        <Icon className={cn('size-4', active ? 'text-accent-text' : 'text-fg-3')} aria-hidden />
        <h1 className="truncate text-[13px] font-medium">{title}</h1>
        <button
          type="button"
          onClick={() => close(win.id)}
          aria-label={t('shell.window.close')}
          title={t('shell.window.close')}
          className="ml-auto rounded-control p-1.5 text-fg-3 hover:bg-danger-subtle hover:text-danger"
        >
          <X className="size-3.5" />
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-auto">
        <AppErrorBoundary
          fallback={<p className="p-4 text-[13px] text-danger">{t('shell.window.failed')}</p>}
        >
          <Suspense
            fallback={<p className="p-4 text-[13px] text-fg-3">{t('shell.window.loading')}</p>}
          >
            <AppWindow
              windowId={win.id}
              {...(win.initialInput !== undefined ? { initialInput: win.initialInput } : {})}
            />
          </Suspense>
        </AppErrorBoundary>
      </div>
    </section>
  )
}

class AppErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: unknown) {
    console.error('[acc] app crashed', error)
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
