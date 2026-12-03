import { Eye, EyeOff, ShieldAlert, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AppWindowProps } from '@/client/registry/types'
import { ToolCard, ToolInput } from '@/client/tools/components'
import { runTool } from '@/client/tools/run'
import { Badge, Button, ErrorBox, Input, Section } from '@/client/ui'
import { pick } from '@/shared/detect'
import { digestHex } from '@/shared/hash'

/** Checks a password via k-anonymity: only 5 hex chars of its SHA-1 leave the device. */
export async function pwnedCount(password: string): Promise<number> {
  const sha1 = (await digestHex('SHA-1', password)).toUpperCase()
  const r = await runTool<{ suffix: string; count: number }[]>(
    'pwnedpasswords',
    'range',
    sha1.slice(0, 5),
  )
  return r.data.find((x) => x.suffix.toUpperCase() === sha1.slice(5))?.count ?? 0
}

export default function PwnedWindow({ initialInput }: AppWindowProps) {
  const { t } = useTranslation()
  const [pw, setPw] = useState('')
  const [show, setShow] = useState(false)
  const [state, setState] = useState<
    | { status: 'idle' | 'loading' }
    | { status: 'done'; count: number }
    | { status: 'error'; message: string }
  >({ status: 'idle' })
  const [email, setEmail] = useState(initialInput ? pick(initialInput, ['email']) : undefined)

  const check = async () => {
    setState({ status: 'loading' })
    try {
      setState({ status: 'done', count: await pwnedCount(pw) })
    } catch (e) {
      setState({ status: 'error', message: (e as Error).message })
    }
  }

  return (
    <div className="flex flex-col gap-6 p-4">
      <Section title={t('apps.pwned.passwordTitle')}>
        <form className="flex gap-2" onSubmit={(e) => (e.preventDefault(), void check())}>
          <div className="relative min-w-0 flex-1">
            <Input
              type={show ? 'text' : 'password'}
              value={pw}
              onChange={(e) => {
                setPw(e.target.value)
                setState({ status: 'idle' })
              }}
              autoComplete="off"
              aria-label={t('apps.pwned.password')}
              placeholder={t('apps.pwned.password')}
              className="w-full pr-9"
              data-sensitive
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              aria-label={t('apps.pwned.toggle')}
              className="absolute top-1.5 right-2 text-fg-3 hover:text-fg"
            >
              {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
          </div>
          <Button type="submit" variant="primary" disabled={!pw || state.status === 'loading'}>
            {t('apps.pwned.check')}
          </Button>
        </form>
        {state.status === 'done' &&
          (state.count > 0 ? (
            <p className="flex items-center gap-2 text-[13px] text-danger">
              <ShieldAlert className="size-4" /> {t('apps.pwned.found', { count: state.count })}
            </p>
          ) : (
            <p className="flex items-center gap-2 text-[13px] text-success">
              <ShieldCheck className="size-4" /> {t('apps.pwned.notFound')}
            </p>
          ))}
        {state.status === 'error' && <ErrorBox>{state.message}</ErrorBox>}
        <p className="text-xs text-fg-3">{t('apps.pwned.kAnon')}</p>
      </Section>

      <Section title={t('apps.pwned.emailTitle')}>
        <ToolInput
          initial={email}
          accepts={['email']}
          onSubmit={setEmail}
          placeholder={t('apps.pwned.emailPlaceholder')}
        />
        <ToolCard<{ name: string; domain: string; date: string; count: number; data: string[] }[]>
          provider="hibp"
          op="breaches"
          input={email}
          title={t('apps.pwned.breaches')}
        >
          {(d) =>
            d.length ? (
              <ul className="flex flex-col gap-1.5 text-[13px]">
                {d.map((b) => (
                  <li key={b.name} className="rounded-control border border-line-subtle p-2">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{b.name}</span>
                      <span className="text-fg-3 tnum">{b.date}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {b.data.map((x) => (
                        <Badge key={x}>{x}</Badge>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="flex items-center gap-2 text-[13px] text-success">
                <ShieldCheck className="size-4" /> {t('apps.pwned.noBreaches')}
              </p>
            )
          }
        </ToolCard>
        <p className="text-xs text-fg-3">{t('apps.pwned.ownOnly')}</p>
      </Section>
    </div>
  )
}
