import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useConfirm } from '@/client/os/confirm'
import { Button } from '@/client/ui'

export function ConfirmDialog() {
  const { t } = useTranslation()
  const current = useConfirm((s) => s.current)
  const answer = useConfirm((s) => s.answer)
  const ok = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (current) requestAnimationFrame(() => ok.current?.focus())
  }, [current])
  if (!current) return null
  return (
    <div
      className="fixed inset-0 z-[9700] grid place-items-center bg-(--overlay) p-4"
      onKeyDown={(e) => e.key === 'Escape' && answer(false)}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        className="acc-window-in w-full max-w-md rounded-panel border border-line bg-surface-3 p-5 shadow-popover"
      >
        <h2 id="confirm-title" className="text-[15px] font-semibold">
          {current.title}
        </h2>
        {current.body && <p className="mt-2 text-[13px] text-fg-2">{current.body}</p>}
        {current.details && (
          <pre
            className="mt-3 max-h-48 overflow-auto rounded-control bg-surface-1 p-2.5 font-mono text-xs break-all whitespace-pre-wrap text-fg"
            data-sensitive
          >
            {current.details}
          </pre>
        )}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => answer(false)} data-testid="confirm-cancel">
            {t('common.cancel')}
          </Button>
          <Button
            ref={ok}
            variant={current.danger ? 'danger' : 'primary'}
            onClick={() => answer(true)}
            data-testid="confirm-ok"
          >
            {current.confirmLabel ?? t('common.confirm')}
          </Button>
        </div>
      </div>
    </div>
  )
}
