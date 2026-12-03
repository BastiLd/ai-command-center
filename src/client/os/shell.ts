import { create } from 'zustand'
import { EDITION } from '@/client/lib/edition'

export type ShellMode = 'desktop' | 'control' | 'hybrid' | 'chat'
export const SHELL_MODES: readonly ShellMode[] =
  EDITION === 'full' ? ['desktop', 'control', 'hybrid', 'chat'] : ['desktop', 'control', 'hybrid']

const KEY = 'acc.shell.v1'

function initial(): ShellMode {
  try {
    const v = localStorage.getItem(KEY) as ShellMode | null
    if (v && SHELL_MODES.includes(v)) return v
  } catch {
    // ignore
  }
  return 'desktop'
}

interface ShellState {
  mode: ShellMode
  setMode(m: ShellMode): void
  next(): void
}

/** Switches shells with a View Transition when supported (progressive enhancement). */
function withTransition(fn: () => void) {
  const root = document.documentElement
  if (typeof document.startViewTransition === 'function' && root.dataset.motion !== 'off') {
    root.dataset.vt = 'shell'
    const tr = document.startViewTransition(fn)
    void tr.finished.finally(() => delete root.dataset.vt)
  } else fn()
}

export const useShell = create<ShellState>()((set, get) => ({
  mode: initial(),
  setMode(mode) {
    if (mode === get().mode || !SHELL_MODES.includes(mode)) return
    withTransition(() => set({ mode }))
    try {
      localStorage.setItem(KEY, mode)
    } catch {
      // ignore
    }
  },
  next() {
    const i = SHELL_MODES.indexOf(get().mode)
    get().setMode(SHELL_MODES[(i + 1) % SHELL_MODES.length]!)
  },
}))
