import { Check, Copy, FileUp } from 'lucide-react'
import { useEffect, useRef, useState, type DragEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/client/lib/cn'
import type { AppWindowProps } from '@/client/registry/types'
import { digestAll, formatBytes, HASH_ALGORITHMS, type HashAlgorithm } from '@/shared/hash'

type Mode = 'text' | 'file'
type Result = Record<HashAlgorithm, string>

export default function HashWindow({ initialInput }: AppWindowProps) {
  const { t, i18n } = useTranslation()
  const [mode, setMode] = useState<Mode>('text')
  const [text, setText] = useState(initialInput ?? '')
  const [file, setFile] = useState<File | null>(null)
  const [result, setResult] = useState<Result | null>(null)
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let cancelled = false
    const run = async () => {
      if (mode === 'text' && text === '') return setResult(null)
      if (mode === 'file' && !file) return setResult(null)
      setBusy(true)
      const data = mode === 'text' ? text : await file!.arrayBuffer()
      const r = await digestAll(data)
      if (!cancelled) {
        setResult(r)
        setBusy(false)
      }
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [mode, text, file])

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const f = e.dataTransfer.files[0]
    if (f) {
      setMode('file')
      setFile(f)
    }
  }

  return (
    <div className="flex h-full flex-col gap-3 p-4">
      <div
        role="tablist"
        className="inline-flex self-start rounded-control border border-line bg-surface-2 p-0.5"
      >
        {(['text', 'file'] as const).map((m) => (
          <button
            key={m}
            role="tab"
            type="button"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={cn(
              'rounded-[calc(var(--r-control)-2px)] px-3 py-1 text-[13px]',
              mode === m ? 'bg-accent text-on-accent' : 'text-fg-2 hover:text-fg',
            )}
          >
            {t(m === 'text' ? 'apps.hash.modeText' : 'apps.hash.modeFile')}
          </button>
        ))}
      </div>

      {mode === 'text' ? (
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t('apps.hash.textPlaceholder')}
          spellCheck={false}
          autoFocus
          aria-label={t('apps.hash.modeText')}
          className="min-h-24 flex-none resize-y rounded-control border border-line bg-surface-2 p-2.5 font-mono text-[13px] text-fg placeholder:text-fg-3 focus:border-accent focus:outline-none"
        />
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            'flex flex-none flex-col items-center gap-2 rounded-control border border-dashed p-5 text-center text-[13px] text-fg-2',
            dragging ? 'border-accent bg-accent-subtle' : 'border-line-strong',
          )}
        >
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-control bg-accent px-3 py-1.5 text-on-accent hover:bg-accent-hover"
          >
            <FileUp className="size-4" aria-hidden />
            {t('apps.hash.chooseFile')}
          </button>
          <span className="text-fg-3">{t('apps.hash.dropHint')}</span>
          {file && (
            <span className="font-mono text-fg">
              {t('apps.hash.fileInfo', {
                name: file.name,
                size: formatBytes(file.size, i18n.language),
              })}
            </span>
          )}
          <input
            ref={inputRef}
            type="file"
            className="hidden"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-auto">
        {busy && !result && <p className="text-[13px] text-fg-3">{t('apps.hash.computing')}</p>}
        {!busy && !result && <p className="text-[13px] text-fg-3">{t('apps.hash.empty')}</p>}
        {result && (
          <dl className="flex flex-col gap-1.5" aria-busy={busy}>
            {HASH_ALGORITHMS.map((a) => (
              <HashRow key={a} label={a} value={result[a]} />
            ))}
          </dl>
        )}
      </div>
      <p className="text-xs text-fg-3">{t('apps.hash.localNote')}</p>
    </div>
  )
}

function HashRow({ label, value }: { label: string; value: string }) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    await navigator.clipboard.writeText(value)
    setCopied(true)
    setTimeout(() => setCopied(false), 1200)
  }
  return (
    <div className="group flex items-start gap-3 rounded-control bg-surface-2 px-2.5 py-2">
      <dt className="w-16 flex-none pt-px text-xs font-medium text-fg-3">{label}</dt>
      <dd
        className="min-w-0 flex-1 font-mono text-[12.5px] break-all text-fg"
        data-testid={`hash-${label}`}
      >
        {value}
      </dd>
      <button
        type="button"
        onClick={() => void copy()}
        title={copied ? t('common.copied') : t('common.copy')}
        aria-label={`${t('common.copy')} ${label}`}
        className="flex-none rounded-[5px] p-1 text-fg-3 hover:bg-surface-3 hover:text-fg"
      >
        {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
      </button>
    </div>
  )
}
