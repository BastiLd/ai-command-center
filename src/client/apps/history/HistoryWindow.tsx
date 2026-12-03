import { RotateCw, Search, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '@/client/lib/api'
import { confirmAction } from '@/client/os/confirm'
import { useWindows } from '@/client/os/windows'
import { Badge, Button, Input } from '@/client/ui'

interface Row {
  id: number
  provider: string
  op: string
  input: string
  ok: number
  cached: number
  error: string | null
  source: string
  created_at: string
}

export default function HistoryWindow() {
  const { t, i18n } = useTranslation()
  const [q, setQ] = useState('')
  const [rows, setRows] = useState<Row[]>([])
  const load = useCallback(
    (query: string) => api<Row[]>(`/history?q=${encodeURIComponent(query)}`).then(setRows),
    [],
  )
  useEffect(() => {
    void Promise.resolve().then(() => load(''))
  }, [load])
  return (
    <div className="flex h-full flex-col">
      <form
        className="flex flex-none gap-2 border-b border-line-subtle p-3"
        onSubmit={(e) => (e.preventDefault(), void load(q))}
      >
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t('apps.history.search')}
          aria-label={t('apps.history.search')}
          className="min-w-0 flex-1"
          autoFocus
        />
        <Button type="submit">
          <Search className="size-4" />
        </Button>
        <Button variant="ghost" onClick={() => void load(q)} aria-label={t('common.refresh')}>
          <RotateCw className="size-4" />
        </Button>
        <Button
          variant="ghost"
          aria-label={t('apps.history.clear')}
          onClick={async () => {
            if (
              await confirmAction({
                title: t('apps.history.clear'),
                body: t('apps.history.clearBody'),
                danger: true,
                confirmLabel: t('common.delete'),
              })
            ) {
              await api('/history', { method: 'DELETE' })
              void load('')
            }
          }}
        >
          <Trash2 className="size-4" />
        </Button>
      </form>
      <div className="min-h-0 flex-1 overflow-auto p-3">
        <table className="w-full text-left text-[13px]">
          <thead className="text-xs text-fg-3">
            <tr>
              <th className="py-1 pr-3 font-medium">{t('apps.history.when')}</th>
              <th className="py-1 pr-3 font-medium">{t('apps.history.tool')}</th>
              <th className="py-1 pr-3 font-medium">{t('apps.history.input')}</th>
              <th className="py-1 font-medium" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-line-subtle align-top">
                <td className="py-1 pr-3 whitespace-nowrap text-fg-3 tnum">
                  {new Date(r.created_at).toLocaleString(i18n.language, {
                    dateStyle: 'short',
                    timeStyle: 'short',
                  })}
                </td>
                <td className="py-1 pr-3 whitespace-nowrap">
                  {r.provider}.{r.op} {r.source !== 'ui' && <Badge>{r.source}</Badge>}
                </td>
                <td className="py-1 pr-3 font-mono text-xs break-all" data-sensitive>
                  <button
                    type="button"
                    className="text-left hover:text-accent-text"
                    onClick={() => useWindows.getState().open('lookup', { initialInput: r.input })}
                  >
                    {r.input}
                  </button>
                </td>
                <td className="py-1">
                  {r.ok ? (
                    r.cached ? (
                      <Badge>{t('tools.cached')}</Badge>
                    ) : (
                      <Badge tone="success">OK</Badge>
                    )
                  ) : (
                    <Badge tone="danger">{r.error ?? t('common.error')}</Badge>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && (
          <p className="py-6 text-center text-[13px] text-fg-3">{t('apps.history.empty')}</p>
        )}
      </div>
    </div>
  )
}
