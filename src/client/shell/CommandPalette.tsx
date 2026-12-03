import { CornerDownLeft, Search } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { create } from 'zustand'
import { cn } from '@/client/lib/cn'
import { collectCommands, rankCommands, type Command } from '@/client/os/commands'

export type PaletteMode = 'all' | 'apps'

interface PaletteState {
  isOpen: boolean
  mode: PaletteMode
  query: string
  open(mode?: PaletteMode, query?: string): void
  close(): void
  toggle(): void
  setQuery(q: string): void
}

export const usePalette = create<PaletteState>()((set, get) => ({
  isOpen: false,
  mode: 'all',
  query: '',
  open(mode = 'all', query = '') {
    set({ isOpen: true, mode, query })
  },
  close() {
    set({ isOpen: false })
  },
  toggle() {
    if (get().isOpen) set({ isOpen: false })
    else set({ isOpen: true, mode: 'all', query: '' })
  },
  setQuery(query) {
    set({ query })
  },
}))

const MAX_RESULTS = 60

export function CommandPalette() {
  const { t } = useTranslation()
  const isOpen = usePalette((s) => s.isOpen)
  const mode = usePalette((s) => s.mode)
  const query = usePalette((s) => s.query)
  const setQuery = usePalette((s) => s.setQuery)
  const close = usePalette((s) => s.close)
  const resetKey = `${isOpen}|${mode}|${query}`
  const [sel, setSel] = useState({ key: '', i: 0 })
  const index = sel.key === resetKey ? sel.i : 0
  const setIndex = (fn: (i: number) => number) => setSel({ key: resetKey, i: fn(index) })
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)

  const results = useMemo(() => {
    if (!isOpen) return []
    const all = collectCommands(query)
    const scoped = mode === 'apps' ? all.filter((c) => c.group === 'apps') : all
    return rankCommands(scoped, query).slice(0, MAX_RESULTS)
  }, [isOpen, mode, query])

  useEffect(() => {
    if (isOpen) requestAnimationFrame(() => inputRef.current?.focus())
  }, [isOpen])
  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${index}"]`)
      ?.scrollIntoView({ block: 'nearest' })
  }, [index])

  if (!isOpen) return null

  const run = (c: Command | undefined) => {
    if (!c) return
    close()
    void c.run()
  }

  // group while keeping rank order of first appearance
  const groups: { group: string; items: { c: Command; i: number }[] }[] = []
  results.forEach((c, i) => {
    let g = groups.find((x) => x.group === c.group)
    if (!g) groups.push((g = { group: c.group, items: [] }))
    g.items.push({ c, i })
  })
  const flat = groups.flatMap((g) => g.items)

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setIndex((i) => Math.min(flat.length - 1, i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setIndex((i) => Math.max(0, i - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      run(flat[index]?.c)
    } else if (e.key === 'Escape') {
      e.preventDefault()
      close()
    }
  }

  let pos = 0
  return (
    <div
      className="fixed inset-0 z-[9500] flex items-start justify-center bg-(--overlay) p-4 pt-[12vh]"
      onPointerDown={(e) => e.target === e.currentTarget && close()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('shell.palette.label')}
        className="acc-window-in flex max-h-[70vh] w-full max-w-xl flex-col overflow-hidden rounded-panel border border-line bg-surface-3 shadow-popover"
      >
        <div className="flex items-center gap-2 border-b border-line-subtle px-3">
          <Search className="size-4 text-fg-3" aria-hidden />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={t(
              mode === 'apps' ? 'shell.palette.placeholderApps' : 'shell.palette.placeholder',
            )}
            aria-label={t('shell.palette.label')}
            aria-activedescendant={flat[index] ? `cmd-${flat[index].c.id}` : undefined}
            aria-controls="palette-list"
            role="combobox"
            aria-expanded="true"
            className="h-12 flex-1 bg-transparent text-[15px] text-fg placeholder:text-fg-3 focus:outline-none"
            data-testid="palette-input"
          />
          <kbd className="rounded-[4px] border border-line px-1.5 text-[11px] text-fg-3">Esc</kbd>
        </div>
        <div
          ref={listRef}
          id="palette-list"
          role="listbox"
          className="min-h-0 flex-1 overflow-y-auto p-1.5"
        >
          {flat.length === 0 && (
            <p className="px-3 py-6 text-center text-[13px] text-fg-3">
              {t('shell.palette.empty')}
            </p>
          )}
          {groups.map((g) => (
            <div
              key={g.group}
              role="group"
              aria-label={t(`shell.palette.groups.${g.group}`, g.group)}
            >
              <div className="px-2.5 pt-2 pb-1 text-[11px] font-medium tracking-wide text-fg-3 uppercase">
                {t(`shell.palette.groups.${g.group}`, g.group)}
              </div>
              {g.items.map(({ c }) => {
                const my = pos++
                const Icon = c.icon
                return (
                  <div
                    key={c.id}
                    id={`cmd-${c.id}`}
                    role="option"
                    aria-selected={my === index}
                    data-index={my}
                    data-testid={`cmd-${c.id}`}
                    onPointerMove={() => my !== index && setIndex(() => my)}
                    onClick={() => run(c)}
                    className={cn(
                      'flex cursor-default items-center gap-3 rounded-control px-2.5 py-2 text-[13px]',
                      my === index ? 'bg-accent-subtle text-fg' : 'text-fg-2',
                    )}
                  >
                    {Icon ? (
                      <Icon className="size-4 flex-none text-fg-3" aria-hidden />
                    ) : (
                      <span className="size-4" />
                    )}
                    <span className="min-w-0 flex-1 truncate">
                      {c.title}
                      {c.subtitle && <span className="ml-2 text-fg-3">{c.subtitle}</span>}
                    </span>
                    {c.shortcut && <kbd className="text-[11px] text-fg-3">{c.shortcut}</kbd>}
                    {my === index && <CornerDownLeft className="size-3.5 text-fg-3" aria-hidden />}
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
