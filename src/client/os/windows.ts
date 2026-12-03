import { create } from 'zustand'
import { getApp } from '@/client/registry'
import {
  clampRect,
  tileRects,
  zoneRect,
  type Rect,
  type Size,
  type SnapZone,
  type TilingLayout,
} from './geometry'
import { debounce, load, save } from './persist'

export const WORKSPACE_COUNT = 4
export const SESSION_KEY = 'acc.session.v1'

export interface WindowState {
  id: string
  appId: string
  workspace: number
  /** the "normal" rectangle (px, relative to the desktop area); kept while snapped */
  rect: Rect
  snap: SnapZone | null
  minimized: boolean
  initialInput?: string
}

export interface WorkspaceState {
  tiling: boolean
  layout: TilingLayout
}

export interface OpenOptions {
  initialInput?: string
  rect?: Rect
  snap?: SnapZone | null
  workspace?: number
}

interface SessionSnapshot {
  version: 1
  windows: WindowState[]
  focusOrder: string[]
  workspaces: WorkspaceState[]
  active: number
}

interface WindowsState {
  windows: WindowState[]
  /** back → front, across all workspaces */
  focusOrder: string[]
  workspaces: WorkspaceState[]
  active: number
  /** size of the desktop area in px */
  area: Size
  snapPreview: SnapZone | null
  hydrated: boolean

  open(appId: string, opts?: OpenOptions): string | undefined
  close(id: string): void
  closeWorkspace(ws?: number): void
  focus(id: string): void
  minimize(id: string): void
  restore(id: string): void
  toggleMaximize(id: string): void
  snapTo(id: string, zone: SnapZone | null): void
  setRect(id: string, rect: Rect): void
  setArea(size: Size): void
  setSnapPreview(zone: SnapZone | null): void
  setWorkspace(ws: number): void
  moveToWorkspace(id: string, ws: number): void
  toggleTiling(ws?: number): void
  setTilingLayout(layout: TilingLayout, ws?: number): void
  cycleFocus(dir?: 1 | -1): void
  hydrate(): Promise<void>
}

let counter = 0
const newId = (appId: string) => `${appId}-${Date.now().toString(36)}${(++counter).toString(36)}`

const defaultWorkspaces = (): WorkspaceState[] =>
  Array.from({ length: WORKSPACE_COUNT }, () => ({
    tiling: false,
    layout: 'master-stack' as const,
  }))

/** Gap between windows and desktop edges, from the --shell-gap token. */
export function shellGap(): number {
  if (typeof getComputedStyle !== 'function') return 8
  const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--shell-gap'))
  return Number.isFinite(v) ? v : 8
}

export const useWindows = create<WindowsState>()((set, get) => ({
  windows: [],
  focusOrder: [],
  workspaces: defaultWorkspaces(),
  active: 0,
  area: { w: 1280, h: 720 },
  snapPreview: null,
  hydrated: false,

  open(appId, opts = {}) {
    const app = getApp(appId)
    if (!app) return undefined
    const s = get()
    const ws = opts.workspace ?? s.active
    if (app.singleton) {
      const existing = s.windows.find((w) => w.appId === appId)
      if (existing) {
        set((st) => ({
          active: existing.workspace,
          windows: st.windows.map((w) =>
            w.id === existing.id
              ? {
                  ...w,
                  minimized: false,
                  ...(opts.initialInput !== undefined ? { initialInput: opts.initialInput } : {}),
                }
              : w,
          ),
        }))
        get().focus(existing.id)
        return existing.id
      }
    }
    const inWs = s.windows.filter((w) => w.workspace === ws).length
    const offset = (inWs % 8) * 28
    const base: Rect = opts.rect ?? {
      x: Math.max(8, Math.round((s.area.w - app.defaultSize.w) / 2 - 140 + offset)),
      y: Math.max(8, Math.round((s.area.h - app.defaultSize.h) / 2 - 60 + offset)),
      w: app.defaultSize.w,
      h: app.defaultSize.h,
    }
    const id = newId(appId)
    const win: WindowState = {
      id,
      appId,
      workspace: ws,
      rect: clampRect(base, s.area, app.minSize),
      snap: opts.snap ?? null,
      minimized: false,
      ...(opts.initialInput !== undefined ? { initialInput: opts.initialInput } : {}),
    }
    set((st) => ({ windows: [...st.windows, win], focusOrder: [...st.focusOrder, id], active: ws }))
    return id
  },

  close(id) {
    set((s) => ({
      windows: s.windows.filter((w) => w.id !== id),
      focusOrder: s.focusOrder.filter((f) => f !== id),
    }))
  },

  closeWorkspace(ws) {
    const target = ws ?? get().active
    const ids = new Set(
      get()
        .windows.filter((w) => w.workspace === target)
        .map((w) => w.id),
    )
    set((s) => ({
      windows: s.windows.filter((w) => !ids.has(w.id)),
      focusOrder: s.focusOrder.filter((f) => !ids.has(f)),
    }))
  },

  focus(id) {
    set((s) =>
      s.focusOrder.at(-1) === id
        ? s
        : { focusOrder: [...s.focusOrder.filter((f) => f !== id), id] },
    )
  },

  minimize(id) {
    set((s) => ({
      windows: s.windows.map((w) => (w.id === id ? { ...w, minimized: true } : w)),
      // move to the back so the next window gets focus
      focusOrder: [id, ...s.focusOrder.filter((f) => f !== id)],
    }))
  },

  restore(id) {
    const win = get().windows.find((w) => w.id === id)
    if (!win) return
    set((s) => ({
      active: win.workspace,
      windows: s.windows.map((w) => (w.id === id ? { ...w, minimized: false } : w)),
    }))
    get().focus(id)
  },

  toggleMaximize(id) {
    set((s) => ({
      windows: s.windows.map((w) =>
        w.id === id
          ? { ...w, snap: w.snap === 'maximize' ? null : 'maximize', minimized: false }
          : w,
      ),
    }))
  },

  snapTo(id, zone) {
    set((s) => ({
      windows: s.windows.map((w) => (w.id === id ? { ...w, snap: zone, minimized: false } : w)),
    }))
    get().focus(id)
  },

  setRect(id, rect) {
    set((s) => ({
      windows: s.windows.map((w) => {
        if (w.id !== id) return w
        const app = getApp(w.appId)
        return { ...w, rect: clampRect(rect, s.area, app?.minSize), snap: null }
      }),
    }))
  },

  setArea(size) {
    const a = get().area
    if (a.w === size.w && a.h === size.h) return
    set({ area: size })
  },

  setSnapPreview(zone) {
    if (get().snapPreview !== zone) set({ snapPreview: zone })
  },

  setWorkspace(ws) {
    if (ws >= 0 && ws < WORKSPACE_COUNT) set({ active: ws })
  },

  moveToWorkspace(id, ws) {
    if (ws < 0 || ws >= WORKSPACE_COUNT) return
    set((s) => ({ windows: s.windows.map((w) => (w.id === id ? { ...w, workspace: ws } : w)) }))
  },

  toggleTiling(ws) {
    const target = ws ?? get().active
    set((s) => ({
      workspaces: s.workspaces.map((w, i) => (i === target ? { ...w, tiling: !w.tiling } : w)),
    }))
  },

  setTilingLayout(layout, ws) {
    const target = ws ?? get().active
    set((s) => ({
      workspaces: s.workspaces.map((w, i) => (i === target ? { ...w, layout, tiling: true } : w)),
    }))
  },

  cycleFocus(dir = 1) {
    const s = get()
    const visible = s.focusOrder.filter((id) => {
      const w = s.windows.find((x) => x.id === id)
      return w && w.workspace === s.active
    })
    if (visible.length < 2) {
      const only = visible[0]
      if (only) get().restore(only)
      return
    }
    const next = dir === 1 ? visible[0]! : visible[visible.length - 2]!
    get().restore(next)
  },

  async hydrate() {
    const snap = await load<SessionSnapshot>(SESSION_KEY)
    if (snap?.version === 1) {
      const windows = snap.windows.filter((w) => getApp(w.appId))
      const ids = new Set(windows.map((w) => w.id))
      set({
        windows,
        focusOrder: snap.focusOrder.filter((id) => ids.has(id)),
        workspaces:
          snap.workspaces?.length === WORKSPACE_COUNT ? snap.workspaces : defaultWorkspaces(),
        active: Math.min(Math.max(snap.active ?? 0, 0), WORKSPACE_COUNT - 1),
      })
    }
    set({ hydrated: true })
  },
}))

/** Effective on-screen rectangles of the visible windows in a workspace. */
export function visibleRects(
  s: Pick<WindowsState, 'windows' | 'workspaces' | 'area' | 'focusOrder'>,
  ws: number,
  gap = 8,
): Record<string, Rect> {
  const wins = s.windows.filter((w) => w.workspace === ws && !w.minimized)
  const work = s.workspaces[ws]
  if (work?.tiling) {
    // stable order: by open order (array order), not focus
    return tileRects(
      wins.map((w) => w.id),
      s.area,
      work.layout,
      gap,
    )
  }
  const out: Record<string, Rect> = {}
  for (const w of wins) {
    const app = getApp(w.appId)
    out[w.id] = w.snap ? zoneRect(w.snap, s.area, gap) : clampRect(w.rect, s.area, app?.minSize)
  }
  return out
}

// Persist the session (debounced) once hydrated.
const persistSession = debounce(() => {
  const s = useWindows.getState()
  if (!s.hydrated) return
  void save<SessionSnapshot>(SESSION_KEY, {
    version: 1,
    windows: s.windows,
    focusOrder: s.focusOrder,
    workspaces: s.workspaces,
    active: s.active,
  })
}, 400)

useWindows.subscribe((s, prev) => {
  if (
    s.windows !== prev.windows ||
    s.focusOrder !== prev.focusOrder ||
    s.workspaces !== prev.workspaces ||
    s.active !== prev.active
  ) {
    persistSession()
  }
})
