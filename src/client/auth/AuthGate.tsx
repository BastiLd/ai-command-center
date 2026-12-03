import { Fingerprint, KeyRound, LifeBuoy, Loader2 } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { EDITION } from '@/client/lib/edition'
import { Backdrop } from '@/client/shell/Backdrop'
import { Button, ErrorBox, Input } from '@/client/ui'
import {
  authStatus,
  loginWithPasskey,
  loginWithRecovery,
  registerPasskey,
  type AuthStatus,
} from './passkey'

/** Shows login / first-time setup before the desktop when the server asks for it. */
export function AuthGate({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus | 'error' | null>(
    EDITION === 'lite' ? { setup: false, local: true, authenticated: true, passkeys: 0 } : null,
  )
  const reload = () => authStatus().then(setStatus, () => setStatus('error'))
  useEffect(() => {
    if (EDITION === 'lite') return
    void reload()
    const onExpired = () => void reload()
    window.addEventListener('acc:login-required', onExpired)
    return () => window.removeEventListener('acc:login-required', onExpired)
  }, [])
  if (status === null)
    return (
      <Center>
        <Loader2 className="size-6 animate-spin text-fg-3" />
      </Center>
    )
  if (status === 'error' || status.authenticated) return <>{children}</>
  return <Login status={status} onDone={() => void reload()} />
}

function Center({ children }: { children: ReactNode }) {
  return (
    <>
      <Backdrop />
      <div className="relative z-10 grid h-full place-items-center p-4">{children}</div>
    </>
  )
}

function Login({ status, onDone }: { status: AuthStatus; onDone: () => void }) {
  const { t } = useTranslation()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [code, setCode] = useState('')
  const [token, setToken] = useState('')
  const [name, setName] = useState(navigator.userAgent.includes('Mobile') ? 'Handy' : 'PC')
  const [mode, setMode] = useState<'passkey' | 'recovery'>('passkey')
  const [recovery, setRecovery] = useState<string[] | null>(null)
  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError((e as Error).message)
    }
    setBusy(false)
  }

  if (recovery) {
    return (
      <Center>
        <div className="glass w-full max-w-md rounded-panel border border-line p-6">
          <h1 className="text-lg font-semibold">{t('auth.recoveryTitle')}</h1>
          <p className="mt-2 text-[13px] text-fg-2">{t('auth.recoveryHint')}</p>
          <ol className="mt-3 grid grid-cols-2 gap-1 font-mono text-[13px]">
            {recovery.map((c) => (
              <li key={c} className="rounded-control bg-surface-2 px-2 py-1">
                {c}
              </li>
            ))}
          </ol>
          <Button variant="primary" className="mt-4 w-full" onClick={onDone}>
            {t('auth.saved')}
          </Button>
        </div>
      </Center>
    )
  }

  return (
    <Center>
      <div
        className="glass w-full max-w-sm rounded-panel border border-line p-6"
        data-testid="login"
      >
        <div className="mb-4 flex items-center gap-2">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" className="size-6" />
          <h1 className="text-lg font-semibold tracking-[-0.01em]">{t('app.name')}</h1>
        </div>
        {status.setup ? (
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => (
              e.preventDefault(),
              void run(async () => {
                const codes = await registerPasskey(name, token.trim().toUpperCase())
                if (codes) setRecovery(codes)
                else onDone()
              })
            )}
          >
            <p className="text-[13px] text-fg-2">{t('auth.setupIntro')}</p>
            <Input
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder={t('auth.setupCode')}
              aria-label={t('auth.setupCode')}
              className="font-mono tracking-widest"
              autoFocus
            />
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('auth.deviceName')}
              aria-label={t('auth.deviceName')}
            />
            <Button type="submit" variant="primary" disabled={busy || token.trim().length < 8}>
              <Fingerprint className="size-4" /> {t('auth.createPasskey')}
            </Button>
            <p className="text-xs text-fg-3">{t('auth.setupHint')}</p>
          </form>
        ) : mode === 'passkey' ? (
          <div className="flex flex-col gap-3">
            <p className="text-[13px] text-fg-2">{t('auth.loginIntro')}</p>
            <Button
              variant="primary"
              disabled={busy}
              onClick={() => void run(async () => (await loginWithPasskey(), onDone()))}
              data-testid="login-passkey"
            >
              <KeyRound className="size-4" /> {t('auth.loginPasskey')}
            </Button>
            <button
              type="button"
              className="text-xs text-fg-3 hover:text-fg"
              onClick={() => setMode('recovery')}
            >
              <LifeBuoy className="mr-1 inline size-3" />
              {t('auth.useRecovery')}
            </button>
          </div>
        ) : (
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => (
              e.preventDefault(),
              void run(async () => (await loginWithRecovery(code), onDone()))
            )}
          >
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="XXXX-XXXX-XXXX"
              aria-label={t('auth.recoveryCode')}
              className="font-mono"
              autoFocus
            />
            <Button type="submit" variant="primary" disabled={busy || code.length < 8}>
              {t('auth.login')}
            </Button>
            <button
              type="button"
              className="text-xs text-fg-3 hover:text-fg"
              onClick={() => setMode('passkey')}
            >
              {t('auth.back')}
            </button>
          </form>
        )}
        {error && (
          <div className="mt-3">
            <ErrorBox>{error}</ErrorBox>
          </div>
        )}
      </div>
    </Center>
  )
}
