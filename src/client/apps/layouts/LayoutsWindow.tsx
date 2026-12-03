import { Download, Play, Save, Trash2, Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Input } from '@/client/ui'
import { downloadText, useLayouts } from '@/client/os/layouts'
import { notify } from '@/client/os/notify'

export default function LayoutsWindow() {
  const { t } = useTranslation()
  const user = useLayouts((s) => s.user)
  const { all, apply, remove, saveCurrent, exportJson, importJson } = useLayouts.getState()
  const [name, setName] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  void user // re-render on changes

  const onImport = async (file: File) => {
    try {
      const n = importJson(await file.text())
      notify({ kind: 'success', title: t('apps.layouts.imported', { count: n }) })
    } catch {
      notify({ kind: 'danger', title: t('apps.layouts.importFailed') })
    }
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          const l = saveCurrent(name || t('apps.layouts.defaultName'))
          setName('')
          notify({ kind: 'success', title: t('apps.layouts.saved', { name: l.name }) })
        }}
      >
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t('apps.layouts.namePlaceholder')}
          aria-label={t('apps.layouts.namePlaceholder')}
          className="flex-1"
        />
        <Button type="submit" variant="primary">
          <Save className="size-4" /> {t('apps.layouts.saveCurrent')}
        </Button>
      </form>

      <ul className="flex flex-col gap-1.5">
        {all().map((l) => (
          <li
            key={l.id}
            className="flex items-center gap-3 rounded-control border border-line-subtle bg-surface-2 px-3 py-2"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium">
                {l.nameKey ? t(l.nameKey) : l.name}
              </p>
              <p className="truncate text-xs text-fg-3">
                {l.builtin ? t('apps.layouts.builtin') : t('apps.layouts.custom')} ·{' '}
                {t('apps.layouts.windows', { count: l.windows.length })}
                {l.tiling ? ` · ${t('apps.layouts.tiling')}` : ''}
              </p>
            </div>
            <Button size="sm" onClick={() => apply(l.id)} data-testid={`apply-layout-${l.id}`}>
              <Play className="size-3.5" /> {t('apps.layouts.apply')}
            </Button>
            {!l.builtin && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => remove(l.id)}
                aria-label={t('common.delete')}
              >
                <Trash2 className="size-3.5" />
              </Button>
            )}
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap gap-2">
        <Button
          variant="ghost"
          onClick={() => downloadText('acc-layouts.json', exportJson())}
          disabled={user.length === 0}
        >
          <Download className="size-4" /> {t('apps.layouts.export')}
        </Button>
        <Button variant="ghost" onClick={() => fileRef.current?.click()}>
          <Upload className="size-4" /> {t('apps.layouts.import')}
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void onImport(f)
            e.target.value = ''
          }}
        />
      </div>
      <p className="text-xs text-fg-3">{t('apps.layouts.hint')}</p>
    </div>
  )
}
