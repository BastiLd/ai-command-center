import { CheckCircle2, Info, TriangleAlert, X, XCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/client/lib/cn'
import { useNotify, type ToastKind } from '@/client/os/notify'

const ICONS: Record<ToastKind, typeof Info> = {
  info: Info,
  success: CheckCircle2,
  warning: TriangleAlert,
  danger: XCircle,
}
const COLORS: Record<ToastKind, string> = {
  info: 'text-info',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
}

export function Toaster() {
  const { t } = useTranslation()
  const toasts = useNotify((s) => s.toasts)
  const dismiss = useNotify((s) => s.dismiss)
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed top-[calc(var(--topbar-h)+8px)] right-3 z-[9800] flex w-80 max-w-[calc(100vw-24px)] flex-col gap-2"
    >
      {toasts.map((toast) => {
        const Icon = ICONS[toast.kind]
        return (
          <div
            key={toast.id}
            role={toast.kind === 'danger' ? 'alert' : 'status'}
            className="acc-window-in pointer-events-auto flex gap-2.5 rounded-tile border border-line bg-surface-3 p-3 shadow-popover"
          >
            <Icon className={cn('mt-px size-4 flex-none', COLORS[toast.kind])} aria-hidden />
            <div className="min-w-0 flex-1 text-[13px]">
              <p className="font-medium text-fg">{toast.title}</p>
              {toast.body && (
                <p className="mt-0.5 break-words text-fg-2" data-sensitive>
                  {toast.body}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismiss(toast.id)}
              aria-label={t('common.close')}
              className="self-start rounded-[5px] p-0.5 text-fg-3 hover:text-fg"
            >
              <X className="size-3.5" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
