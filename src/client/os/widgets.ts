import type { ComponentType } from 'react'
import { create } from 'zustand'
import type { Edition } from '@/client/registry/types'

export type WidgetSize = '1x1' | '2x1' | '2x2'
export const WIDGET_SIZES: WidgetSize[] = ['1x1', '2x1', '2x2']

export interface WidgetDef {
  id: string
  titleKey: string
  defaultSize: WidgetSize
  editions: Edition[]
  Component: ComponentType<{ size: WidgetSize }>
}

const defs = new Map<string, WidgetDef>()

/** Widgets register themselves (shell/widgets/*); later phases add more. */
export function registerWidget(def: WidgetDef) {
  defs.set(def.id, def)
}
export const getWidget = (id: string) => defs.get(id)
export const allWidgets = () => [...defs.values()]

export interface PlacedWidget {
  id: string
  size: WidgetSize
}

const KEY = 'acc.widgets.v1'
export const DEFAULT_WIDGETS: PlacedWidget[] = [
  { id: 'clock', size: '1x1' },
  { id: 'server', size: '1x1' },
  { id: 'quick-lookup', size: '2x1' },
  { id: 'toggles', size: '2x1' },
  { id: 'ai', size: '2x1' },
  { id: 'status-pages', size: '2x2' },
  { id: 'devices', size: '2x2' },
  { id: 'kev', size: '2x2' },
  { id: 'apps', size: '2x2' },
  { id: 'alerts', size: '2x1' },
  { id: 'speed', size: '1x1' },
  { id: 'keys', size: '1x1' },
]

function load(): PlacedWidget[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (Array.isArray(v))
      return v.filter(
        (w): w is PlacedWidget => !!w && typeof w.id === 'string' && WIDGET_SIZES.includes(w.size),
      )
  } catch {
    // ignore
  }
  return DEFAULT_WIDGETS
}

interface WidgetsState {
  placed: PlacedWidget[]
  editing: boolean
  setEditing(e: boolean): void
  move(from: number, to: number): void
  add(id: string): void
  remove(index: number): void
  cycleSize(index: number): void
  reset(): void
}

function persist(placed: PlacedWidget[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(placed))
  } catch {
    // ignore
  }
}

export const useWidgets = create<WidgetsState>()((set, get) => ({
  placed: load(),
  editing: false,
  setEditing(editing) {
    set({ editing })
  },
  move(from, to) {
    const placed = [...get().placed]
    const [item] = placed.splice(from, 1)
    if (!item) return
    placed.splice(to, 0, item)
    set({ placed })
    persist(placed)
  },
  add(id) {
    const def = getWidget(id)
    if (!def) return
    const placed = [...get().placed, { id, size: def.defaultSize }]
    set({ placed })
    persist(placed)
  },
  remove(index) {
    const placed = get().placed.filter((_, i) => i !== index)
    set({ placed })
    persist(placed)
  },
  cycleSize(index) {
    const placed = get().placed.map((w, i) =>
      i === index
        ? { ...w, size: WIDGET_SIZES[(WIDGET_SIZES.indexOf(w.size) + 1) % WIDGET_SIZES.length]! }
        : w,
    )
    set({ placed })
    persist(placed)
  },
  reset() {
    set({ placed: DEFAULT_WIDGETS })
    persist(DEFAULT_WIDGETS)
  },
}))
