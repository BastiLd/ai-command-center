import { Download, FileText, Plus, Printer, Star, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '@/client/lib/api'
import { cn } from '@/client/lib/cn'
import { getActiveCase, setActiveCase } from '@/client/os/cases'
import { confirmAction } from '@/client/os/confirm'
import { downloadText } from '@/client/os/layouts'
import type { AppWindowProps } from '@/client/registry/types'
import { JsonTree } from '@/client/tools/components'
import { Badge, Button, Input, Textarea } from '@/client/ui'
import { Markdown } from '@/client/ui/Markdown'
import { detect } from '@/shared/detect'
import { caseToMarkdown, type CaseData } from '@/shared/report'

interface CaseRow {
  id: number
  title: string
  status: string
  items: number
  updated_at: string
}

export default function CasesWindow({ initialInput }: AppWindowProps) {
  const { t } = useTranslation()
  const [list, setList] = useState<CaseRow[]>([])
  const [selected, setSelected] = useState<number | null>(getActiveCase())
  const [active, setActive] = useState<number | null>(getActiveCase())
  const [title, setTitle] = useState('')
  const loadList = useCallback(() => api<CaseRow[]>('/cases').then(setList), [])
  useEffect(() => {
    void Promise.resolve().then(loadList)
  }, [loadList])

  const create = async () => {
    const r = await api<{ id: number }>('/cases', {
      method: 'POST',
      body: JSON.stringify({ title: title.trim() || t('apps.cases.untitled') }),
    })
    setTitle('')
    setActiveCase(r.id)
    setActive(r.id)
    setSelected(r.id)
    if (initialInput) {
      const d = detect(initialInput)[0]
      if (d)
        await api(`/cases/${r.id}/items`, {
          method: 'POST',
          body: JSON.stringify({
            kind: 'indicator',
            title: d.value,
            content: { kind: d.kind, value: d.value },
          }),
        })
    }
    void loadList()
  }

  return (
    <div className="flex h-full">
      <aside className="flex w-60 flex-none flex-col border-r border-line-subtle">
        <form
          className="flex gap-1.5 border-b border-line-subtle p-2"
          onSubmit={(e) => (e.preventDefault(), void create())}
        >
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t('apps.cases.newPlaceholder')}
            aria-label={t('apps.cases.newPlaceholder')}
            className="min-w-0 flex-1"
          />
          <Button type="submit" size="sm" aria-label={t('apps.cases.new')}>
            <Plus className="size-3.5" />
          </Button>
        </form>
        <ul className="min-h-0 flex-1 overflow-auto p-1.5">
          {list.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => setSelected(c.id)}
                className={cn(
                  'flex w-full items-center gap-2 rounded-control px-2 py-1.5 text-left text-[13px]',
                  selected === c.id ? 'bg-accent-subtle' : 'hover:bg-surface-2',
                )}
              >
                {active === c.id && (
                  <Star
                    className="size-3 flex-none fill-current text-warning"
                    aria-label={t('apps.cases.active')}
                  />
                )}
                <span
                  className={cn(
                    'min-w-0 flex-1 truncate',
                    c.status === 'closed' && 'text-fg-3 line-through',
                  )}
                  data-sensitive
                >
                  {c.title}
                </span>
                <span className="text-xs text-fg-3 tnum">{c.items}</span>
              </button>
            </li>
          ))}
          {list.length === 0 && <li className="p-2 text-xs text-fg-3">{t('apps.cases.empty')}</li>}
        </ul>
      </aside>
      <div className="min-w-0 flex-1 overflow-auto">
        {selected ? (
          <CaseDetail
            key={selected}
            id={selected}
            isActive={active === selected}
            onActivate={() => (setActiveCase(selected), setActive(selected))}
            onChange={loadList}
            onDeleted={() => (
              setSelected(null),
              active === selected && (setActiveCase(null), setActive(null)),
              void loadList()
            )}
          />
        ) : (
          <p className="p-6 text-[13px] text-fg-3">{t('apps.cases.hint')}</p>
        )}
      </div>
    </div>
  )
}

function CaseDetail({
  id,
  isActive,
  onActivate,
  onChange,
  onDeleted,
}: {
  id: number
  isActive: boolean
  onActivate: () => void
  onChange: () => void
  onDeleted: () => void
}) {
  const { t, i18n } = useTranslation()
  const [c, setC] = useState<CaseData | null>(null)
  const [note, setNote] = useState('')
  const [indicator, setIndicator] = useState('')
  const [print, setPrint] = useState(false)
  const load = useCallback(() => api<CaseData>(`/cases/${id}`).then(setC), [id])
  useEffect(() => {
    void Promise.resolve().then(load)
  }, [load])
  if (!c) return <p className="p-4 text-[13px] text-fg-3">{t('common.loading')}</p>

  const patch = async (p: Partial<CaseData>) => {
    await api(`/cases/${id}`, { method: 'PATCH', body: JSON.stringify(p) })
    void load()
    onChange()
  }
  const addItem = async (item: { kind: string; title: string; content: unknown }) => {
    await api(`/cases/${id}/items`, { method: 'POST', body: JSON.stringify(item) })
    void load()
    onChange()
  }
  const labels = {
    indicators: t('apps.cases.indicators'),
    notes: t('apps.cases.notes'),
    results: t('apps.cases.results'),
    status: t('apps.cases.status'),
    created: t('apps.cases.created'),
    updated: t('apps.cases.updated'),
  }
  const md = caseToMarkdown(c, labels)
  const fileName = `${c.title.replace(/[^\p{L}\p{N}-]+/gu, '-').slice(0, 60) || 'fall'}.md`

  if (print) {
    return (
      <div className="flex flex-col gap-3 p-4">
        <div className="flex gap-2 print:hidden">
          <Button onClick={() => window.print()} variant="primary">
            <Printer className="size-4" /> {t('apps.cases.printNow')}
          </Button>
          <Button variant="ghost" onClick={() => setPrint(false)}>
            {t('common.close')}
          </Button>
        </div>
        <article className="acc-print rounded-tile bg-surface-1 p-4 text-[13px]">
          <Markdown text={md} />
        </article>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Input
          defaultValue={c.title}
          onBlur={(e) => e.target.value !== c.title && void patch({ title: e.target.value })}
          aria-label={t('apps.cases.title_')}
          className="min-w-0 flex-1 text-[15px] font-semibold"
          data-sensitive
        />
        <Badge tone={c.status === 'open' ? 'success' : 'neutral'}>
          {t(`apps.cases.states.${c.status}`)}
        </Badge>
      </div>
      <Textarea
        defaultValue={c.description}
        onBlur={(e) =>
          e.target.value !== c.description && void patch({ description: e.target.value })
        }
        placeholder={t('apps.cases.description_')}
        aria-label={t('apps.cases.description_')}
        rows={3}
        data-sensitive
      />
      <div className="flex flex-wrap gap-2">
        {!isActive && (
          <Button size="sm" onClick={onActivate}>
            <Star className="size-3.5" /> {t('apps.cases.makeActive')}
          </Button>
        )}
        <Button
          size="sm"
          onClick={() => void patch({ status: c.status === 'open' ? 'closed' : 'open' })}
        >
          {c.status === 'open' ? t('apps.cases.close') : t('apps.cases.reopen')}
        </Button>
        <Button size="sm" onClick={() => downloadText(fileName, md, 'text/markdown')}>
          <Download className="size-3.5" /> Markdown
        </Button>
        <Button size="sm" onClick={() => setPrint(true)}>
          <FileText className="size-3.5" /> PDF / {t('apps.cases.print')}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="ml-auto"
          onClick={async () =>
            (await confirmAction({
              title: t('apps.cases.deleteTitle'),
              body: t('apps.cases.deleteBody'),
              danger: true,
              confirmLabel: t('common.delete'),
            })) && (await api(`/cases/${id}`, { method: 'DELETE' }), onDeleted())
          }
        >
          <Trash2 className="size-3.5" />
        </Button>
      </div>

      <form
        className="flex gap-2"
        onSubmit={(e) => (
          e.preventDefault(),
          indicator.trim() &&
            void (async () => {
              const d = detect(indicator)[0]!
              await addItem({
                kind: 'indicator',
                title: d.value,
                content: { kind: d.kind, value: d.value },
              })
              setIndicator('')
            })()
        )}
      >
        <Input
          value={indicator}
          onChange={(e) => setIndicator(e.target.value)}
          placeholder={t('apps.cases.addIndicator')}
          aria-label={t('apps.cases.addIndicator')}
          className="min-w-0 flex-1 font-mono"
        />
        <Button type="submit" size="sm">
          {t('common.add')}
        </Button>
      </form>
      <form
        className="flex gap-2"
        onSubmit={(e) => (
          e.preventDefault(),
          note.trim() &&
            void addItem({
              kind: 'note',
              title: new Date().toLocaleString(i18n.language),
              content: { text: note },
            }).then(() => setNote(''))
        )}
      >
        <Textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={t('apps.cases.addNote')}
          aria-label={t('apps.cases.addNote')}
          rows={2}
          className="min-w-0 flex-1"
        />
        <Button type="submit" size="sm" className="self-end">
          {t('common.add')}
        </Button>
      </form>

      <ul className="flex flex-col gap-2">
        {c.items.map((i) => (
          <li key={i.id} className="rounded-tile border border-line-subtle bg-surface-2 p-3">
            <div className="mb-1 flex items-center gap-2 text-[13px]">
              <Badge
                tone={i.kind === 'indicator' ? 'accent' : i.kind === 'note' ? 'info' : 'neutral'}
              >
                {t(`apps.cases.kinds.${i.kind}`)}
              </Badge>
              <span className="min-w-0 flex-1 truncate font-medium" data-sensitive>
                {i.title}
              </span>
              <button
                type="button"
                aria-label={t('common.delete')}
                className="text-fg-3 hover:text-danger"
                onClick={async () => (
                  await api(`/cases/${id}/items/${i.id}`, { method: 'DELETE' }),
                  void load()
                )}
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
            {i.kind === 'note' ? (
              <p className="text-[13px] whitespace-pre-wrap" data-sensitive>
                {String((i.content as { text?: string })?.text ?? '')}
              </p>
            ) : i.kind === 'result' ? (
              <details>
                <summary className="cursor-pointer text-xs text-fg-3">
                  {t('common.details')}
                </summary>
                <div className="mt-2">
                  <JsonTree data={i.content} />
                </div>
              </details>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  )
}
