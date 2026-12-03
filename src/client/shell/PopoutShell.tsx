import { Suspense, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { getApp } from '@/client/registry'
import { Backdrop } from './Backdrop'
import { AppErrorBoundary } from './Window'

/** A single app in its own browser window (multi-monitor). */
export function PopoutShell({ appId, input }: { appId: string; input?: string }) {
  const { t } = useTranslation()
  const app = getApp(appId)
  const title = app ? `${t(app.titleKey)} – ${t('app.name')}` : t('app.name')
  useEffect(() => {
    document.title = title
  }, [title])
  if (!app) return <p className="p-6 text-fg-2">{t('shell.window.failed')}</p>
  const AppWindow = app.Window
  return (
    <>
      <Backdrop />
      <div className="relative z-10 h-full overflow-auto bg-surface-1">
        <AppErrorBoundary fallback={<p className="p-4 text-danger">{t('shell.window.failed')}</p>}>
          <Suspense fallback={<p className="p-4 text-fg-3">{t('shell.window.loading')}</p>}>
            <AppWindow windowId={`popout-${appId}`} {...(input ? { initialInput: input } : {})} />
          </Suspense>
        </AppErrorBoundary>
      </div>
    </>
  )
}
