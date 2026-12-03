import { LayoutGrid } from 'lucide-react'
import { create } from 'zustand'
import { useTranslation } from 'react-i18next'
import { cn } from '@/client/lib/cn'
import { EDITION } from '@/client/lib/edition'
import { useWindows } from '@/client/os/windows'
import { getApp } from '@/client/registry'
import { usePalette } from './CommandPalette'

const KEY = 'acc.dock.v1'
const DEFAULT_PINNED = [
  'lookup',
  'launcher',
  'ip-intel',
  'dns',
  'url-check',
  'ai-chat',
  'status',
  'settings',
]

function loadPinned(): string[] {
  try {
    const raw = localStorage.getItem(KEY)
    const v: unknown = raw ? JSON.parse(raw) : null
    if (Array.isArray(v) && v.every((x) => typeof x === 'string')) return v
  } catch {
    // ignore
  }
  return DEFAULT_PINNED
}

interface DockState {
  pinned: string[]
  togglePin(appId: string): void
}

export const useDock = create<DockState>()((set, get) => ({
  pinned: loadPinned(),
  togglePin(appId) {
    const p = get().pinned
    const pinned = p.includes(appId) ? p.filter((x) => x !== appId) : [...p, appId]
    set({ pinned })
    try {
      localStorage.setItem(KEY, JSON.stringify(pinned))
    } catch {
      // ignore
    }
  },
}))

export function Dock() {
  const { t } = useTranslation()
  const pinned = useDock((s) => s.pinned)
  const togglePin = useDock((s) => s.togglePin)
  const windows = useWindows((s) => s.windows)
  const focusOrder = useWindows((s) => s.focusOrder)
  const active = useWindows((s) => s.active)
  const openPalette = usePalette((s) => s.open)

  const running = [...new Set(windows.map((w) => w.appId))]
  const ids = [...pinned, ...running.filter((id) => !pinned.includes(id))].filter((id) => {
    const app = getApp(id)
    return app && app.editions.includes(EDITION)
  })

  const onClick = (appId: string) => {
    const s = useWindows.getState()
    const mine = s.windows.filter((w) => w.appId === appId)
    if (mine.length === 0) {
      s.open(appId)
      return
    }
    const top = [...s.focusOrder]
      .reverse()
      .map((id) => mine.find((w) => w.id === id))
      .find(Boolean)
    if (!top) return
    const isFront = s.focusOrder.at(-1) === top.id && !top.minimized && top.workspace === s.active
    if (isFront) s.minimize(top.id)
    else s.restore(top.id)
  }

  return (
    <nav
      aria-label={t('shell.dock.label')}
      className="chrome-ui pointer-events-none absolute inset-x-0 bottom-0 z-[5000] flex justify-center pb-[max(env(safe-area-inset-bottom),8px)]"
    >
      <div className="glass pointer-events-auto flex max-w-[calc(100vw-16px)] items-center gap-1 overflow-x-auto rounded-panel border border-line-subtle p-1.5 shadow-popover">
        <DockButton
          label={t('shell.dock.allApps')}
          onClick={() => openPalette('apps')}
          testId="dock-apps"
        >
          <LayoutGrid className="size-5" />
        </DockButton>
        <span className="mx-0.5 h-6 w-px bg-line" aria-hidden />
        {ids.map((id) => {
          const app = getApp(id)!
          const Icon = app.icon
          const mine = windows.filter((w) => w.appId === id)
          const inWs = mine.some((w) => w.workspace === active)
          const front = mine.some(
            (w) => focusOrder.at(-1) === w.id && !w.minimized && w.workspace === active,
          )
          return (
            <DockButton
              key={id}
              label={`${t(app.titleKey)}${pinned.includes(id) ? '' : ` · ${t('shell.dock.unpinnedHint')}`}`}
              onClick={() => onClick(id)}
              onContextMenu={(e) => {
                e.preventDefault()
                togglePin(id)
              }}
              testId={`dock-${id}`}
              active={front}
            >
              <Icon className="size-5" />
              {mine.length > 0 && (
                <span
                  aria-hidden
                  className={cn(
                    'absolute bottom-0.5 left-1/2 h-1 -translate-x-1/2 rounded-full',
                    inWs ? 'w-3 bg-accent' : 'w-1 bg-fg-3',
                  )}
                />
              )}
            </DockButton>
          )
        })}
      </div>
    </nav>
  )
}

function DockButton({
  label,
  onClick,
  onContextMenu,
  children,
  testId,
  active,
}: {
  label: string
  onClick: () => void
  onContextMenu?: (e: React.MouseEvent) => void
  children: React.ReactNode
  testId?: string
  active?: boolean
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      data-testid={testId}
      onClick={onClick}
      onContextMenu={onContextMenu}
      className={cn(
        'relative grid size-10 flex-none place-items-center rounded-tile text-fg-2 transition-[transform,background-color] duration-(--dur-1) ease-(--ease-out) hover:-translate-y-0.5 hover:bg-surface-3 hover:text-fg active:translate-y-0',
        active && 'bg-surface-3 text-accent-text',
      )}
    >
      {children}
    </button>
  )
}
