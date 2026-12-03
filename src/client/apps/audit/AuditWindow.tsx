import { ShieldCheck, ShieldX } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '@/client/lib/api'
import { Badge, Button } from '@/client/ui'

interface Entry {
  id: number
  ts: string
  actor: string
  action: string
  detail: string
  hash: string
}

export default function AuditWindow() {
  const { t, i18n } = useTranslation()
  const [rows, setRows] = useState<Entry[]>([])
  const [verify, setVerify] = useState<{ ok: boolean; checked: number; brokenAt?: number } | null>(
    null,
  )
  const load = useCallback(async () => {
    setRows(await api<Entry[]>('/audit'))
    setVerify(await api('/audit/verify'))
  }, [])
  useEffect(() => {
    void Promise.resolve().then(load)
  }, [load])
  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-none items-center gap-3 border-b border-line-subtle p-3 text-[13px]">
        {verify &&
          (verify.ok ? (
            <span className="flex items-center gap-1.5 text-success">
              <ShieldCheck className="size-4" /> {t('apps.audit.intact', { count: verify.checked })}
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-danger">
              <ShieldX className="size-4" /> {t('apps.audit.broken', { id: verify.brokenAt })}
            </span>
          ))}
        <Button size="sm" className="ml-auto" onClick={() => void load()}>
          {t('apps.audit.verify')}
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-3">
        <ol className="flex flex-col gap-1 text-[13px]">
          {rows.map((r) => (
            <li
              key={r.id}
              className="grid grid-cols-[auto_auto_1fr] items-baseline gap-x-3 border-t border-line-subtle py-1.5 first:border-0"
            >
              <span className="text-xs text-fg-3 tnum">
                {new Date(r.ts).toLocaleString(i18n.language, {
                  dateStyle: 'short',
                  timeStyle: 'medium',
                })}
              </span>
              <Badge tone={r.actor === 'ai' ? 'accent' : r.actor === 'system' ? 'neutral' : 'info'}>
                {t(`apps.audit.actors.${r.actor}`)}
              </Badge>
              <span className="min-w-0">
                <span className="font-medium">{r.action}</span>{' '}
                <span className="font-mono text-xs break-all text-fg-2" data-sensitive>
                  {r.detail === '{}' ? '' : r.detail}
                </span>
              </span>
              <span className="col-span-3 truncate font-mono text-[10px] text-fg-3" title={r.hash}>
                #{r.id} · {r.hash.slice(0, 24)}…
              </span>
            </li>
          ))}
        </ol>
        {rows.length === 0 && (
          <p className="py-6 text-center text-[13px] text-fg-3">{t('apps.audit.empty')}</p>
        )}
        <p className="mt-3 text-xs text-fg-3">{t('apps.audit.note')}</p>
      </div>
    </div>
  )
}
