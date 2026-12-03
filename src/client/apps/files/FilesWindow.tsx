import {
  ChevronRight,
  Download,
  FilePlus,
  FileText,
  Folder,
  FolderPlus,
  Hash,
  Pencil,
  Trash2,
  Upload,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { confirmAction } from '@/client/os/confirm'
import { useWindows } from '@/client/os/windows'
import { Button, Textarea } from '@/client/ui'
import { formatBytes } from '@/shared/hash'
import { useVfs, type VNode } from './vfs'

export default function FilesWindow() {
  const { t, i18n } = useTranslation()
  const nodes = useVfs((s) => s.nodes)
  const loaded = useVfs((s) => s.loaded)
  const vfs = useVfs.getState()
  const [cwd, setCwd] = useState<string | null>(null)
  const [open, setOpen] = useState<{ node: VNode; text?: string; url?: string } | null>(null)
  const upRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!useVfs.getState().loaded) void useVfs.getState().load()
  }, [])
  void nodes

  const crumbs: VNode[] = []
  for (let id = cwd; id;) {
    const n = vfs.nodes.find((x) => x.id === id)
    if (!n) break
    crumbs.unshift(n)
    id = n.parent
  }

  const openFile = async (n: VNode) => {
    const blob = await vfs.readFile(n.id)
    if (!blob) return
    if (n.mime?.startsWith('text') || /\.(md|txt|json|csv|log)$/i.test(n.name))
      setOpen({ node: n, text: await blob.text() })
    else if (n.mime?.startsWith('image/')) setOpen({ node: n, url: URL.createObjectURL(blob) })
    else download(n)
  }
  const download = async (n: VNode) => {
    const blob = await vfs.readFile(n.id)
    if (!blob) return
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = n.name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  if (open) {
    return (
      <div className="flex h-full flex-col gap-2 p-3">
        <div className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{open.node.name}</span>
          {open.text !== undefined && (
            <Button
              size="sm"
              variant="primary"
              onClick={async () => (
                await vfs.writeFile(
                  open.node.parent,
                  open.node.name,
                  new Blob([open.text!], { type: open.node.mime || 'text/plain' }),
                ),
                setOpen(null)
              )}
            >
              {t('common.save')}
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => (open.url && URL.revokeObjectURL(open.url), setOpen(null))}
          >
            {t('common.close')}
          </Button>
        </div>
        {open.text !== undefined ? (
          <Textarea
            value={open.text}
            onChange={(e) => setOpen({ ...open, text: e.target.value })}
            className="min-h-0 flex-1 font-mono text-xs"
            aria-label={open.node.name}
          />
        ) : (
          <img src={open.url} alt={open.node.name} className="min-h-0 flex-1 object-contain" />
        )}
      </div>
    )
  }

  return (
    <div
      className="flex h-full flex-col"
      onDragOver={(e) => e.preventDefault()}
      onDrop={async (e) => {
        e.preventDefault()
        for (const f of Array.from(e.dataTransfer.files)) await vfs.writeFile(cwd, f.name, f)
      }}
    >
      <div className="flex flex-none flex-wrap items-center gap-1 border-b border-line-subtle p-2 text-[13px]">
        <button
          type="button"
          className="rounded-control px-1.5 py-0.5 hover:bg-surface-3"
          onClick={() => setCwd(null)}
        >
          {t('apps.files.root')}
        </button>
        {crumbs.map((c) => (
          <span key={c.id} className="flex items-center gap-1">
            <ChevronRight className="size-3 text-fg-3" />
            <button
              type="button"
              className="rounded-control px-1.5 py-0.5 hover:bg-surface-3"
              onClick={() => setCwd(c.id)}
            >
              {c.name}
            </button>
          </span>
        ))}
        <div className="ml-auto flex gap-1">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => vfs.mkdir(cwd, t('apps.files.newFolder'))}
          >
            <FolderPlus className="size-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={async () => {
              const n = await vfs.writeFile(
                cwd,
                `${t('apps.files.newNote')}.md`,
                new Blob([''], { type: 'text/markdown' }),
              )
              void openFile(n)
            }}
          >
            <FilePlus className="size-3.5" />
          </Button>
          <Button size="sm" variant="ghost" onClick={() => upRef.current?.click()}>
            <Upload className="size-3.5" />
          </Button>
          <input
            ref={upRef}
            type="file"
            multiple
            className="hidden"
            onChange={async (e) => {
              for (const f of Array.from(e.target.files ?? [])) await vfs.writeFile(cwd, f.name, f)
              e.target.value = ''
            }}
          />
        </div>
      </div>
      <ul className="min-h-0 flex-1 overflow-auto p-2">
        {loaded && vfs.children(cwd).length === 0 && (
          <li className="p-4 text-center text-[13px] text-fg-3">{t('apps.files.empty')}</li>
        )}
        {vfs.children(cwd).map((n) => (
          <li
            key={n.id}
            className="group flex items-center gap-2 rounded-control px-2 py-1.5 text-[13px] hover:bg-surface-2"
          >
            {n.type === 'dir' ? (
              <Folder className="size-4 text-accent-text" />
            ) : (
              <FileText className="size-4 text-fg-3" />
            )}
            <button
              type="button"
              className="min-w-0 flex-1 truncate text-left"
              onDoubleClick={() => (n.type === 'dir' ? setCwd(n.id) : void openFile(n))}
              onClick={() => n.type === 'dir' && setCwd(n.id)}
            >
              {n.name}
            </button>
            <span className="text-xs text-fg-3 tnum">
              {n.type === 'file' ? formatBytes(n.size ?? 0, i18n.language) : ''}
            </span>
            <span className="flex gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100">
              {n.type === 'file' && (
                <IconBtn label={t('common.open')} onClick={() => void openFile(n)}>
                  <FileText className="size-3.5" />
                </IconBtn>
              )}
              {n.type === 'file' && (
                <IconBtn
                  label="Hash"
                  onClick={async () => {
                    const b = await vfs.readFile(n.id)
                    if (b)
                      useWindows.getState().open('file-check', {
                        initialInput: Array.from(
                          new Uint8Array(
                            await crypto.subtle.digest('SHA-256', await b.arrayBuffer()),
                          ),
                          (x) => x.toString(16).padStart(2, '0'),
                        ).join(''),
                      })
                  }}
                >
                  <Hash className="size-3.5" />
                </IconBtn>
              )}
              {n.type === 'file' && (
                <IconBtn label={t('apps.files.download')} onClick={() => void download(n)}>
                  <Download className="size-3.5" />
                </IconBtn>
              )}
              <IconBtn
                label={t('common.edit')}
                onClick={() => {
                  const name = window.prompt(t('apps.files.rename'), n.name)
                  if (name) vfs.rename(n.id, name)
                }}
              >
                <Pencil className="size-3.5" />
              </IconBtn>
              <IconBtn
                label={t('common.delete')}
                onClick={async () =>
                  (await confirmAction({
                    title: t('apps.files.deleteTitle', { name: n.name }),
                    danger: true,
                    confirmLabel: t('common.delete'),
                  })) && void vfs.remove(n.id)
                }
              >
                <Trash2 className="size-3.5" />
              </IconBtn>
            </span>
          </li>
        ))}
      </ul>
      <p className="flex-none px-3 pb-2 text-[11px] text-fg-3">{t('apps.files.note')}</p>
    </div>
  )
}

function IconBtn({
  label,
  onClick,
  children,
}: {
  label: string
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="rounded-[5px] p-1 text-fg-3 hover:bg-surface-3 hover:text-fg"
    >
      {children}
    </button>
  )
}
