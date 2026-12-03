import { create } from 'zustand'
import { getApp } from '@/client/registry'

/**
 * Phase 0 window store: open / close / focus with a cascade layout.
 * The full window engine (drag, resize, snapping, tiling, layouts) replaces this in phase 1.
 */
export interface WindowState {
  id: string
  appId: string
  x: number
  y: number
  w: number
  h: number
  initialInput?: string
}

interface WindowsState {
  windows: WindowState[]
  /** back → front */
  focusOrder: string[]
  open(appId: string, initialInput?: string): string | undefined
  close(id: string): void
  focus(id: string): void
}

let counter = 0
const CASCADE = 28

export const useWindows = create<WindowsState>()((set, get) => ({
  windows: [],
  focusOrder: [],
  open(appId, initialInput) {
    const app = getApp(appId)
    if (!app) return undefined
    const existing = get().windows.find((w) => w.appId === appId)
    if (app.singleton && existing) {
      get().focus(existing.id)
      return existing.id
    }
    const n = get().windows.length
    const id = `${appId}-${++counter}`
    const win: WindowState = {
      id,
      appId,
      x: 120 + (n % 8) * CASCADE,
      y: 24 + (n % 8) * CASCADE,
      w: app.defaultSize.w,
      h: app.defaultSize.h,
      ...(initialInput !== undefined ? { initialInput } : {}),
    }
    set((s) => ({ windows: [...s.windows, win], focusOrder: [...s.focusOrder, id] }))
    return id
  },
  close(id) {
    set((s) => ({
      windows: s.windows.filter((w) => w.id !== id),
      focusOrder: s.focusOrder.filter((f) => f !== id),
    }))
  },
  focus(id) {
    set((s) =>
      s.focusOrder.at(-1) === id
        ? s
        : { focusOrder: [...s.focusOrder.filter((f) => f !== id), id] },
    )
  },
}))
