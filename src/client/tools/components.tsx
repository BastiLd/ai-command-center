import { ExternalLink, FolderPlus, KeyRound, Loader2, RefreshCw, Search } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { getProvider } from '@/shared/providers'
import { detect, type InputKind } from '@/shared/detect'
import { cn } from '@/client/lib/cn'
import { EDITION } from '@/client/lib/edition'
import { addToActiveCase } from '@/client/os/cases'
import { useWindows } from '@/client/os/windows'
import { Badge, Button, ErrorBox, Input } from '@/client/ui'
import { toolAvailable, useTool, type ToolState } from './run'

/** Input bar that refangs and validates the value against the accepted kinds. */
export function ToolInput({
  initial,
  accepts,
  onSubmit,
  placeholder,
  buttonLabel,
}: {
  initial?: string
  accepts: InputKind[]
  onSubmit: (value: string) => void
  placeholder?: string
  buttonLabel?: string
}) {
  const { t } = useTranslation()
  const [value, setValue] = useState(initial ?? '')
  const det = value.trim() ? detect(value) : []
  const match =
    det.find((d) => accepts.includes(d.kind)) ??
    (accepts.includes('domain') ? det.find((d) => d.host) : undefined)
  const normalised = match ? (accepts.includes(match.kind) ? match.value : match.host!) : undefined
  const invalid = !!value.trim() && !normalised
  return (
    <form
      className="flex flex-col gap-1"
      onSubmit={(e) => {
        e.preventDefault()
        if (normalised) onSubmit(normalised)
      }}
    >
      <div className="flex gap-2">
        <Input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={placeholder ?? t('tools.inputPlaceholder', { kinds: accepts.join(', ') })}
          aria-label={placeholder ?? t('tools.input')}
          aria-invalid={invalid}
          spellCheck={false}
          autoFocus
          className={cn('min-w-0 flex-1 font-mono', invalid && 'border-warning')}
          data-testid="tool-input"
        />
        <Button type="submit" variant="primary" disabled={!normalised}>
          <Search className="size-4" /> {buttonLabel ?? t('common.search')}
        </Button>
      </div>
      {invalid && (
        <p className="text-xs text-warning">
          {t('tools.invalidInput', { kinds: accepts.join(', ') })}
        </p>
      )}
    </form>
  )
}

/** One provider operation shown as a card: status, attribution, cache badge, refresh, key hints. */
export function ToolCard<T>({
  provider,
  op,
  input,
  title,
  params,
  auto = true,
  children,
  className,
}: {
  provider: string
  op: string
  input: string | undefined
  title: string
  params?: Record<string, unknown>
  auto?: boolean
  children: (data: T) => ReactNode
  className?: string
}) {
  const { t } = useTranslation()
  const meta = getProvider(provider)
  const { state, run } = useTool<T>(provider, op, input, params, auto)
  const available = toolAvailable(provider, op)

  return (
    <section
      className={cn(
        'flex min-w-0 flex-col gap-2 rounded-tile border border-line-subtle bg-surface-2 p-3',
        className,
      )}
      data-tool={`${provider}.${op}`}
    >
      <header className="flex items-center gap-2">
        <h3 className="text-[13px] font-medium">{title}</h3>
        {meta && (
          <a
            href={meta.homepage}
            target="_blank"
            rel="noreferrer noopener"
            className="text-xs text-fg-3 hover:text-fg-2"
          >
            {meta.name}
          </a>
        )}
        {state.status === 'done' && state.result.cached && <Badge>{t('tools.cached')}</Badge>}
        <div className="ml-auto flex items-center gap-1">
          {EDITION === 'full' && state.status === 'done' && (
            <button
              type="button"
              onClick={() =>
                void addToActiveCase({
                  kind: 'result',
                  title: `${title} · ${state.result.input}`,
                  content: state.result.data,
                })
              }
              title={t('apps.cases.addResult')}
              aria-label={t('apps.cases.addResult')}
              className="rounded-[5px] p-1 text-fg-3 hover:bg-surface-3 hover:text-fg"
            >
              <FolderPlus className="size-3.5" />
            </button>
          )}
          {state.status === 'loading' && (
            <Loader2 className="size-3.5 animate-spin text-fg-3" aria-label={t('common.loading')} />
          )}
          {available && input && (
            <button
              type="button"
              onClick={() => void run(true)}
              title={t('common.refresh')}
              aria-label={t('common.refresh')}
              className="rounded-[5px] p-1 text-fg-3 hover:bg-surface-3 hover:text-fg"
            >
              <RefreshCw className="size-3.5" />
            </button>
          )}
        </div>
      </header>
      {!available ? (
        <p className="text-xs text-fg-3">{t('tools.needsBackend')}</p>
      ) : !input ? null : (
        <ToolBody state={state} provider={provider} auto={auto} onRun={() => void run()}>
          {children}
        </ToolBody>
      )}
      {meta?.termsKey && <p className="text-[11px] text-fg-3">{t(meta.termsKey)}</p>}
    </section>
  )
}

function ToolBody<T>({
  state,
  provider,
  children,
  auto,
  onRun,
}: {
  state: ToolState<T>
  provider: string
  children: (d: T) => ReactNode
  auto: boolean
  onRun: () => void
}) {
  const { t } = useTranslation()
  const meta = getProvider(provider)
  if (state.status === 'idle')
    return auto ? null : (
      <Button size="sm" onClick={onRun}>
        {t('common.run')}
      </Button>
    )
  if (state.status === 'loading') return <p className="text-xs text-fg-3">{t('common.loading')}</p>
  if (state.status === 'error') {
    if (state.error.code === 'missing_key') {
      return (
        <div className="flex flex-wrap items-center gap-2 text-xs text-fg-2">
          <KeyRound className="size-3.5 text-warning" />
          {t('tools.missingKey', { name: meta?.name ?? provider })}
          <Button
            size="sm"
            onClick={() =>
              useWindows.getState().open('keys', { initialInput: meta?.keyName ?? provider })
            }
          >
            {t('tools.addKey')}
          </Button>
          {meta?.keyUrl && (
            <a
              href={meta.keyUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="inline-flex items-center gap-1 text-accent-text hover:underline"
            >
              {t('tools.getKey')} <ExternalLink className="size-3" />
            </a>
          )}
        </div>
      )
    }
    if (state.error.code === 'not_found')
      return <p className="text-xs text-fg-3">{t('tools.notFound')}</p>
    return (
      <ErrorBox>
        {t(`tools.errors.${state.error.code}`, { defaultValue: state.error.message })}
      </ErrorBox>
    )
  }
  return <>{children(state.result.data)}</>
}

/** Generic, text-only JSON renderer (external data is untrusted). */
export function JsonTree({ data, depth = 0 }: { data: unknown; depth?: number }) {
  if (data === null || data === undefined) return <span className="text-fg-3">–</span>
  if (typeof data !== 'object') return <span className="break-all">{String(data)}</span>
  if (Array.isArray(data)) {
    if (data.length === 0) return <span className="text-fg-3">[]</span>
    if (data.every((x) => typeof x !== 'object' || x === null))
      return <span className="break-all">{data.map(String).join(', ')}</span>
    return (
      <ol className="flex flex-col gap-1 border-l border-line-subtle pl-2">
        {data.slice(0, 200).map((x, i) => (
          <li key={i}>
            <JsonTree data={x} depth={depth + 1} />
          </li>
        ))}
      </ol>
    )
  }
  const entries = Object.entries(data as Record<string, unknown>)
  return (
    <dl
      className={cn(
        'grid grid-cols-[max-content_1fr] gap-x-3 gap-y-0.5 font-mono text-xs',
        depth > 0 && 'border-l border-line-subtle pl-2',
      )}
      data-sensitive
    >
      {entries.slice(0, 200).map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-fg-3">{k}</dt>
          <dd className="min-w-0 text-fg">
            <JsonTree data={v} depth={depth + 1} />
          </dd>
        </div>
      ))}
    </dl>
  )
}

export function ExtLink({ href, children }: { href: string; children: ReactNode }) {
  let safe = '#'
  try {
    const u = new URL(href)
    if (u.protocol === 'https:' || u.protocol === 'http:') safe = u.toString()
  } catch {
    // not a URL – render inert
  }
  return (
    <a
      href={safe}
      target="_blank"
      rel="noreferrer noopener"
      className="inline-flex items-center gap-1 break-all text-accent-text hover:underline"
    >
      {children}
      <ExternalLink className="size-3 flex-none" />
    </a>
  )
}

/** Shared layout for tool apps: input on top, scrolling result grid below. */
export function ToolLayout({ input, children }: { input: ReactNode; children: ReactNode }) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex-none border-b border-line-subtle p-3">{input}</div>
      <div className="min-h-0 flex-1 overflow-auto p-3">
        <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(100%,340px),1fr))]">
          {children}
        </div>
      </div>
    </div>
  )
}
