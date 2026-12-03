import { Fingerprint, LogOut, RefreshCw, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { logout, registerPasskey } from '@/client/auth/passkey'
import { api } from '@/client/lib/api'
import { confirmAction } from '@/client/os/confirm'
import { notify } from '@/client/os/notify'
import { Button, ErrorBox, Input, Section } from '@/client/ui'

interface Passkey {
  id: string
  name: string
  rpId: string
  createdAt: string
  lastUsed: string | null
}

export default function SecurityWindow() {
  const { t, i18n } = useTranslation()
  const [list, setList] = useState<Passkey[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [codes, setCodes] = useState<string[] | null>(null)
  const load = useCallback(
    () => api<Passkey[]>('/auth/passkeys').then(setList, (e: Error) => setError(e.message)),
    [],
  )
  useEffect(() => {
    void Promise.resolve().then(load)
  }, [load])
  return (
    <div className="flex flex-col gap-5 p-4">
      {error && (
        <ErrorBox>{error === 'Login required' ? t('apps.security.noLogin') : error}</ErrorBox>
      )}
      <Section title={t('apps.security.passkeys')}>
        <ul className="flex flex-col gap-1">
          {list?.map((p) => (
            <li
              key={p.id}
              className="flex items-center gap-2 rounded-control bg-surface-2 px-3 py-2 text-[13px]"
            >
              <Fingerprint className="size-4 text-accent-text" />
              <span className="font-medium">{p.name}</span>
              <span className="font-mono text-xs text-fg-3">{p.rpId}</span>
              <span className="ml-auto text-xs text-fg-3">
                {p.lastUsed ? new Date(p.lastUsed).toLocaleDateString(i18n.language) : '–'}
              </span>
              <button
                type="button"
                aria-label={t('common.delete')}
                className="text-fg-3 hover:text-danger"
                onClick={async () =>
                  (await confirmAction({
                    title: t('apps.security.removeTitle'),
                    danger: true,
                    confirmLabel: t('common.delete'),
                  })) &&
                  api(`/auth/passkeys/${encodeURIComponent(p.id)}`, { method: 'DELETE' }).then(
                    load,
                    (e: Error) => notify({ kind: 'danger', title: e.message }),
                  )
                }
              >
                <Trash2 className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
        <form
          className="flex gap-2"
          onSubmit={(e) => (
            e.preventDefault(),
            registerPasskey(name || location.hostname).then(
              () => (
                setName(''),
                notify({ kind: 'success', title: t('apps.security.added') }),
                void load()
              ),
              (err: Error) => notify({ kind: 'danger', title: err.message }),
            )
          )}
        >
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t('auth.deviceName')}
            aria-label={t('auth.deviceName')}
            className="min-w-0 flex-1"
          />
          <Button type="submit">
            <Fingerprint className="size-4" /> {t('apps.security.add')}
          </Button>
        </form>
        <p className="text-xs text-fg-3">
          {t('apps.security.passkeyHint', { host: location.hostname })}
        </p>
      </Section>
      <Section title={t('apps.security.recovery')}>
        <Button
          onClick={async () =>
            (await confirmAction({
              title: t('apps.security.regenTitle'),
              body: t('apps.security.regenBody'),
            })) &&
            setCodes(
              (
                await api<{ codes: string[] }>('/auth/recovery-codes', {
                  method: 'POST',
                  body: '{}',
                })
              ).codes,
            )
          }
        >
          <RefreshCw className="size-4" /> {t('apps.security.regen')}
        </Button>
        {codes && (
          <ol className="grid grid-cols-2 gap-1 font-mono text-[13px]">
            {codes.map((c) => (
              <li key={c} className="rounded-control bg-surface-2 px-2 py-1">
                {c}
              </li>
            ))}
          </ol>
        )}
        <p className="text-xs text-fg-3">{t('apps.security.recoveryHint')}</p>
      </Section>
      <Section title={t('apps.security.sessions')}>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => void logout().then(() => location.reload())}>
            <LogOut className="size-4" /> {t('apps.security.logout')}
          </Button>
          <Button
            variant="danger"
            onClick={async () =>
              (await confirmAction({ title: t('apps.security.revokeTitle'), danger: true })) &&
              api('/auth/sessions/revoke-all', { method: 'POST', body: '{}' }).then(() =>
                location.reload(),
              )
            }
          >
            {t('apps.security.revokeAll')}
          </Button>
        </div>
        <p className="text-xs text-fg-3">{t('apps.security.resetHint')}</p>
      </Section>
    </div>
  )
}
