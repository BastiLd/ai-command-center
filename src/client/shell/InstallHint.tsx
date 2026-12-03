import { Download, Share, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/client/ui'

const KEY = 'acc.installHint.v1'
interface BeforeInstallPrompt extends Event {
  prompt(): Promise<void>
}

const isStandalone = () =>
  matchMedia('(display-mode: standalone)').matches ||
  (navigator as { standalone?: boolean }).standalone === true
const isIos = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

/** iOS has no install prompt: show the "Share → Add to Home Screen" steps once; elsewhere offer the native prompt. */
export function InstallHint() {
  const { t } = useTranslation()
  const [dismissed, setDismissed] = useState(
    () => localStorage.getItem(KEY) === '1' || isStandalone(),
  )
  const [prompt, setPrompt] = useState<BeforeInstallPrompt | null>(null)
  useEffect(() => {
    const on = (e: Event) => {
      e.preventDefault()
      setPrompt(e as BeforeInstallPrompt)
    }
    window.addEventListener('beforeinstallprompt', on)
    return () => window.removeEventListener('beforeinstallprompt', on)
  }, [])
  const close = () => {
    localStorage.setItem(KEY, '1')
    setDismissed(true)
  }
  if (dismissed || (!isIos() && !prompt)) return null
  return (
    <div
      className="glass fixed inset-x-3 bottom-[calc(var(--dock-height)+20px)] z-[9600] mx-auto flex max-w-md items-start gap-3 rounded-panel border border-line p-3 text-[13px] shadow-popover sm:bottom-auto sm:top-[calc(var(--topbar-h)+12px)]"
      role="dialog"
      aria-label={t('install.title')}
    >
      {isIos() ? (
        <Share className="mt-0.5 size-4 flex-none text-accent-text" />
      ) : (
        <Download className="mt-0.5 size-4 flex-none text-accent-text" />
      )}
      <div className="min-w-0 flex-1">
        <p className="font-medium">{t('install.title')}</p>
        <p className="mt-0.5 text-fg-2">{isIos() ? t('install.ios') : t('install.other')}</p>
        {prompt && (
          <Button
            size="sm"
            variant="primary"
            className="mt-2"
            onClick={() => void prompt.prompt().then(close)}
          >
            {t('install.button')}
          </Button>
        )}
      </div>
      <button
        type="button"
        onClick={close}
        aria-label={t('common.close')}
        className="text-fg-3 hover:text-fg"
      >
        <X className="size-4" />
      </button>
    </div>
  )
}
