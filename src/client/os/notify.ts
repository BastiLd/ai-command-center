import { create } from 'zustand'

export type ToastKind = 'info' | 'success' | 'warning' | 'danger'

export interface Toast {
  id: number
  kind: ToastKind
  title: string
  body?: string
  at: number
}

interface NotifyState {
  toasts: Toast[]
  /** muted while presentation mode is on */
  muted: boolean
  push(t: Omit<Toast, 'id' | 'at'>, ttlMs?: number): void
  dismiss(id: number): void
  setMuted(m: boolean): void
}

let seq = 0

export const useNotify = create<NotifyState>()((set, get) => ({
  toasts: [],
  muted: false,
  push(t, ttlMs = 4500) {
    if (get().muted && t.kind !== 'danger') return
    const toast: Toast = { ...t, id: ++seq, at: Date.now() }
    set((s) => ({ toasts: [...s.toasts.slice(-4), toast] }))
    if (ttlMs > 0) setTimeout(() => get().dismiss(toast.id), ttlMs)
  },
  dismiss(id) {
    set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) }))
  },
  setMuted(m) {
    set({ muted: m })
  },
}))

export const notify = (t: Omit<Toast, 'id' | 'at'>, ttlMs?: number) =>
  useNotify.getState().push(t, ttlMs)
