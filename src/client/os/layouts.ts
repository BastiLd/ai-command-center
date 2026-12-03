import { create } from 'zustand'
import { EDITION } from '@/client/lib/edition'
import { getApp } from '@/client/registry'
import { fromRelative, toRelative, type Rect, type SnapZone, type TilingLayout } from './geometry'
import { load, save } from './persist'
import { useWindows } from './windows'

export interface LayoutWindow {
  appId: string
  /** fractions of the desktop area (0–1) */
  rel: Rect
  snap: SnapZone | null
  initialInput?: string
}

export interface LayoutTemplate {
  id: string
  name: string
  /** i18n key for built-in templates (name is the fallback) */
  nameKey?: string
  builtin?: boolean
  viewport: { w: number; h: number }
  windows: LayoutWindow[]
  tiling: boolean
  tilingLayout: TilingLayout
  createdAt: number
  version: 1
}

const KEY = 'acc.layouts.v1'

const tpl = (
  id: string,
  windows: [appId: string, snap: SnapZone][],
  tilingLayout: TilingLayout = 'master-stack',
  tiling = true,
): LayoutTemplate => ({
  id,
  name: id,
  nameKey: `layouts.builtin.${id}`,
  builtin: true,
  viewport: { w: 1600, h: 900 },
  windows: windows.map(([appId, snap]) => ({
    appId,
    rel: { x: 0.1, y: 0.1, w: 0.4, h: 0.5 },
    snap,
  })),
  tiling,
  tilingLayout,
  createdAt: 0,
  version: 1,
})

/** Built-in templates (from the decisions): apps that are missing in an edition are skipped. */
export const BUILTIN_LAYOUTS: readonly LayoutTemplate[] = [
  tpl('phishing', [
    ['lookup', 'left'],
    ['url-check', 'top-right'],
    ['dns', 'bottom-right'],
    ['wayback', 'right'],
  ]),
  tpl('security', [
    ['ip-intel', 'left'],
    ['dns', 'top-right'],
    ['certs', 'bottom-right'],
    ['cve', 'right'],
  ]),
  tpl('osint', [
    ['lookup', 'left'],
    ['launcher', 'right'],
    ['wayback', 'right'],
    ['exif', 'right'],
  ]),
  tpl(
    'homelab',
    [
      ['status', 'left'],
      ['devices', 'right'],
      ['homelab', 'right'],
      ['net-tools', 'right'],
    ],
    'grid',
  ),
  tpl(
    'flights',
    [
      ['flights', 'left'],
      ['geo', 'right'],
    ],
    'columns',
  ),
  tpl(
    'morning',
    [
      ['status', 'left'],
      ['cve', 'right'],
      ['devices', 'right'],
      ['history', 'right'],
    ],
    'grid',
  ),
]

export function validateLayout(x: unknown): LayoutTemplate | null {
  if (!x || typeof x !== 'object') return null
  const o = x as Partial<LayoutTemplate>
  if (o.version !== 1 || typeof o.name !== 'string' || !Array.isArray(o.windows)) return null
  const windows = o.windows
    .filter(
      (w): w is LayoutWindow =>
        !!w &&
        typeof w.appId === 'string' &&
        !!w.rel &&
        ['x', 'y', 'w', 'h'].every(
          (k) => typeof (w.rel as unknown as Record<string, unknown>)[k] === 'number',
        ),
    )
    .map((w) => ({
      appId: w.appId,
      rel: w.rel,
      snap: w.snap ?? null,
      ...(typeof w.initialInput === 'string' ? { initialInput: w.initialInput } : {}),
    }))
  return {
    id: typeof o.id === 'string' && o.id ? o.id : `layout-${Date.now().toString(36)}`,
    name: o.name.slice(0, 80),
    viewport: o.viewport ?? { w: 1600, h: 900 },
    windows,
    tiling: !!o.tiling,
    tilingLayout: o.tilingLayout ?? 'master-stack',
    createdAt: typeof o.createdAt === 'number' ? o.createdAt : Date.now(),
    version: 1,
  }
}

interface LayoutsState {
  user: LayoutTemplate[]
  loaded: boolean
  load(): Promise<void>
  all(): LayoutTemplate[]
  saveCurrent(name: string): LayoutTemplate
  apply(id: string): boolean
  remove(id: string): void
  importJson(text: string): number
  exportJson(ids?: string[]): string
}

function persist(user: LayoutTemplate[]) {
  void save(KEY, user)
}

export const useLayouts = create<LayoutsState>()((set, get) => ({
  user: [],
  loaded: false,
  async load() {
    const stored = await load<unknown[]>(KEY)
    const user = Array.isArray(stored)
      ? stored.map(validateLayout).filter((l): l is LayoutTemplate => !!l)
      : []
    set({ user, loaded: true })
  },
  all() {
    return [...BUILTIN_LAYOUTS, ...get().user]
  },
  saveCurrent(name) {
    const w = useWindows.getState()
    const work = w.workspaces[w.active]
    const windows: LayoutWindow[] = w.windows
      .filter((x) => x.workspace === w.active && !x.minimized)
      .map((x) => ({
        appId: x.appId,
        rel: toRelative(x.rect, w.area),
        snap: x.snap,
        ...(x.initialInput ? { initialInput: x.initialInput } : {}),
      }))
    const layout: LayoutTemplate = {
      id: `layout-${Date.now().toString(36)}`,
      name: name.trim().slice(0, 80) || 'Layout',
      viewport: { ...w.area },
      windows,
      tiling: work?.tiling ?? false,
      tilingLayout: work?.layout ?? 'master-stack',
      createdAt: Date.now(),
      version: 1,
    }
    const user = [...get().user, layout]
    set({ user })
    persist(user)
    return layout
  },
  apply(id) {
    const layout = get()
      .all()
      .find((l) => l.id === id)
    if (!layout) return false
    const w = useWindows.getState()
    w.closeWorkspace(w.active)
    const ws = w.active
    useWindows.setState((s) => ({
      workspaces: s.workspaces.map((x, i) =>
        i === ws ? { tiling: layout.tiling, layout: layout.tilingLayout } : x,
      ),
    }))
    for (const lw of layout.windows) {
      const app = getApp(lw.appId)
      if (!app || !app.editions.includes(EDITION)) continue
      useWindows.getState().open(lw.appId, {
        rect: fromRelative(lw.rel, useWindows.getState().area),
        snap: lw.snap,
        workspace: ws,
        ...(lw.initialInput ? { initialInput: lw.initialInput } : {}),
      })
    }
    return true
  },
  remove(id) {
    const user = get().user.filter((l) => l.id !== id)
    set({ user })
    persist(user)
  },
  importJson(text) {
    const parsed: unknown = JSON.parse(text)
    const list = Array.isArray(parsed) ? parsed : [parsed]
    const valid = list.map(validateLayout).filter((l): l is LayoutTemplate => !!l)
    const existing = new Set(get().user.map((l) => l.id))
    const fresh = valid.map((l) =>
      existing.has(l.id) ? { ...l, id: `${l.id}-${Date.now().toString(36)}` } : l,
    )
    const user = [...get().user, ...fresh]
    set({ user })
    persist(user)
    return fresh.length
  },
  exportJson(ids) {
    const list = ids ? get().user.filter((l) => ids.includes(l.id)) : get().user
    return JSON.stringify(list, null, 2)
  },
}))

/** Triggers a JSON download in the browser. */
export function downloadText(filename: string, text: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
