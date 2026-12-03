import { Download, Pencil, Plus, Trash2, Upload } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { downloadText } from '@/client/os/layouts'
import { notify } from '@/client/os/notify'
import type { AppWindowProps } from '@/client/registry/types'
import {
  BUILTIN_LINKS,
  fillTemplate,
  useCustomTools,
  validateLinkTool,
  type LinkTool,
} from '@/client/tools/catalog'
import { ExtLink } from '@/client/tools/components'
import { Badge, Button, Input, Section } from '@/client/ui'
import { detect, type InputKind } from '@/shared/detect'

const KINDS: InputKind[] = [
  'ipv4',
  'ipv6',
  'cidr',
  'asn',
  'domain',
  'url',
  'email',
  'md5',
  'sha1',
  'sha256',
  'username',
  'coordinates',
  'cve',
  'image',
  'text',
]

export default function LauncherWindow({ initialInput }: AppWindowProps) {
  const { t } = useTranslation()
  const [value, setValue] = useState(initialInput ?? '')
  const [editing, setEditing] = useState<LinkTool | null>(null)
  const custom = useCustomTools((s) => s.tools)
  const fileRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    void useCustomTools.getState().load()
  }, [])

  const det = value.trim() ? detect(value)[0] : undefined
  const tools = useMemo(() => [...BUILTIN_LINKS, ...custom], [custom])
  const matching = det
    ? tools.filter(
        (x) =>
          x.accepts.includes(det.kind) ||
          (det.host && x.accepts.includes('domain') && det.kind !== 'domain'),
      )
    : tools
  const grouped = Object.entries(
    matching.reduce<Record<string, LinkTool[]>>(
      (acc, x) => ((acc[x.category] ??= []).push(x), acc),
      {},
    ),
  )

  const href = (tool: LinkTool) => {
    if (!det) return tool.template.replace(/\{\w+\}/g, '')
    if (tool.accepts.includes(det.kind)) return fillTemplate(tool.template, det.kind, det.value)
    return fillTemplate(tool.template, 'domain', det.host ?? det.value)
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-none flex-col gap-1 border-b border-line-subtle p-3">
        <div className="flex gap-2">
          <Input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={t('apps.launcher.placeholder')}
            aria-label={t('apps.launcher.placeholder')}
            className="min-w-0 flex-1 font-mono"
            autoFocus
          />
          <Button
            onClick={() =>
              setEditing({
                id: '',
                name: '',
                category: 'custom',
                template: 'https://',
                accepts: ['domain'],
                custom: true,
              })
            }
          >
            <Plus className="size-4" /> {t('apps.launcher.newTool')}
          </Button>
        </div>
        {det && (
          <p className="text-xs text-fg-3">
            {t('apps.launcher.detected', { kind: t(`kinds.${det.kind}`) })}
          </p>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-3">
        {editing && <ToolEditor tool={editing} onClose={() => setEditing(null)} />}
        <div className="flex flex-col gap-4">
          {grouped.map(([cat, list]) => (
            <Section key={cat} title={t(`categories.${cat}`, { defaultValue: cat })}>
              <ul className="grid gap-1.5 [grid-template-columns:repeat(auto-fill,minmax(min(100%,240px),1fr))]">
                {list.map((tool) => (
                  <li
                    key={tool.id}
                    className="flex items-center gap-2 rounded-control border border-line-subtle bg-surface-2 px-2.5 py-2 text-[13px]"
                  >
                    <div className="min-w-0 flex-1">
                      <ExtLink href={href(tool)}>{tool.name}</ExtLink>
                      {tool.noteKey && <p className="text-[11px] text-fg-3">{t(tool.noteKey)}</p>}
                    </div>
                    {tool.custom && (
                      <>
                        <button
                          type="button"
                          aria-label={t('common.edit')}
                          onClick={() => setEditing(tool)}
                          className="text-fg-3 hover:text-fg"
                        >
                          <Pencil className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={t('common.delete')}
                          onClick={() => useCustomTools.getState().remove(tool.id)}
                          className="text-fg-3 hover:text-danger"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </Section>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            variant="ghost"
            disabled={!custom.length}
            onClick={() => downloadText('acc-tools.json', JSON.stringify(custom, null, 2))}
          >
            <Download className="size-4" /> {t('apps.launcher.export')}
          </Button>
          <Button variant="ghost" onClick={() => fileRef.current?.click()}>
            <Upload className="size-4" /> {t('apps.launcher.import')}
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              try {
                notify({
                  kind: 'success',
                  title: t('apps.launcher.imported', {
                    count: useCustomTools.getState().importJson(await f.text()),
                  }),
                })
              } catch {
                notify({ kind: 'danger', title: t('apps.launcher.importFailed') })
              }
            }}
          />
        </div>
        <p className="mt-3 text-xs text-fg-3">{t('apps.launcher.note')}</p>
      </div>
    </div>
  )
}

function ToolEditor({ tool, onClose }: { tool: LinkTool; onClose: () => void }) {
  const { t } = useTranslation()
  const [draft, setDraft] = useState(tool)
  const valid = validateLinkTool(draft)
  const toggle = (k: InputKind) =>
    setDraft((d) => ({
      ...d,
      accepts: d.accepts.includes(k) ? d.accepts.filter((x) => x !== k) : [...d.accepts, k],
    }))
  return (
    <form
      className="mb-4 flex flex-col gap-2 rounded-tile border border-accent/40 bg-surface-2 p-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (!valid) return
        useCustomTools.getState().upsert(valid)
        onClose()
      }}
    >
      <h3 className="text-[13px] font-medium">
        {tool.id ? t('apps.launcher.editTool') : t('apps.launcher.newTool')}
      </h3>
      <div className="grid gap-2 sm:grid-cols-2">
        <Input
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
          placeholder={t('apps.launcher.name')}
          aria-label={t('apps.launcher.name')}
          required
        />
        <Input
          value={draft.category}
          onChange={(e) => setDraft({ ...draft, category: e.target.value })}
          placeholder={t('apps.launcher.category')}
          aria-label={t('apps.launcher.category')}
        />
      </div>
      <Input
        value={draft.template}
        onChange={(e) => setDraft({ ...draft, template: e.target.value })}
        placeholder="https://example.org/search?q={value}"
        aria-label={t('apps.launcher.template')}
        className="font-mono"
      />
      <p className="text-[11px] text-fg-3">{t('apps.launcher.placeholders')}</p>
      <div className="flex flex-wrap gap-1">
        {KINDS.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => toggle(k)}
            aria-pressed={draft.accepts.includes(k)}
          >
            <Badge tone={draft.accepts.includes(k) ? 'accent' : 'neutral'}>{t(`kinds.${k}`)}</Badge>
          </button>
        ))}
      </div>
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" variant="primary" disabled={!valid}>
          {t('common.save')}
        </Button>
      </div>
    </form>
  )
}
