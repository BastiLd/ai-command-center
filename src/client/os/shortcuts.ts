import { create } from 'zustand'

/**
 * Own, editable shortcut scheme. Defaults avoid keys Windows and browsers reserve
 * (Alt+Tab, Win+arrows, Ctrl+W/T/N).
 */
export const SHORTCUT_ACTIONS = [
  'palette',
  'snapLeft',
  'snapRight',
  'maximize',
  'minimize',
  'closeWindow',
  'cycleWindows',
  'toggleTiling',
  'workspace1',
  'workspace2',
  'workspace3',
  'workspace4',
  'presentation',
  'shellNext',
  'aiMode',
] as const
export type ShortcutAction = (typeof SHORTCUT_ACTIONS)[number]

export const DEFAULT_SHORTCUTS: Record<ShortcutAction, string> = {
  palette: 'Ctrl+K',
  snapLeft: 'Alt+Shift+ArrowLeft',
  snapRight: 'Alt+Shift+ArrowRight',
  maximize: 'Alt+Shift+ArrowUp',
  minimize: 'Alt+Shift+ArrowDown',
  closeWindow: 'Alt+Shift+Q',
  cycleWindows: 'Alt+Shift+Tab',
  toggleTiling: 'Alt+Shift+T',
  workspace1: 'Alt+Shift+1',
  workspace2: 'Alt+Shift+2',
  workspace3: 'Alt+Shift+3',
  workspace4: 'Alt+Shift+4',
  presentation: 'Alt+Shift+P',
  shellNext: 'Alt+Shift+M',
  aiMode: 'Shift+Tab',
}

const KEY = 'acc.shortcuts.v1'

/** Normalises a KeyboardEvent to "Ctrl+Alt+Shift+Meta+Key". Digits use e.code so Shift+1 stays "1". */
export function comboFromEvent(
  e: Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'metaKey'>,
): string {
  const parts: string[] = []
  if (e.ctrlKey) parts.push('Ctrl')
  if (e.altKey) parts.push('Alt')
  if (e.shiftKey) parts.push('Shift')
  if (e.metaKey) parts.push('Meta')
  let key = e.key
  if (/^Digit\d$/.test(e.code)) key = e.code.slice(5)
  else if (/^Key[A-Z]$/.test(e.code)) key = e.code.slice(3)
  else if (key === ' ') key = 'Space'
  else if (key.length === 1) key = key.toUpperCase()
  if (['Control', 'Alt', 'Shift', 'Meta'].includes(key)) return parts.join('+')
  parts.push(key)
  return parts.join('+')
}

export function formatCombo(combo: string): string {
  return combo
    .replace('ArrowLeft', '←')
    .replace('ArrowRight', '→')
    .replace('ArrowUp', '↑')
    .replace('ArrowDown', '↓')
    .replace(/\+/g, ' + ')
}

function loadOverrides(): Partial<Record<ShortcutAction, string>> {
  try {
    const raw = localStorage.getItem(KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : {}
    if (!parsed || typeof parsed !== 'object') return {}
    const out: Partial<Record<ShortcutAction, string>> = {}
    for (const a of SHORTCUT_ACTIONS) {
      const v = (parsed as Record<string, unknown>)[a]
      if (typeof v === 'string') out[a] = v
    }
    return out
  } catch {
    return {}
  }
}

interface ShortcutState {
  bindings: Record<ShortcutAction, string>
  set(action: ShortcutAction, combo: string): void
  reset(): void
}

export const useShortcuts = create<ShortcutState>()((set, get) => ({
  bindings: { ...DEFAULT_SHORTCUTS, ...loadOverrides() },
  set(action, combo) {
    const bindings = { ...get().bindings, [action]: combo }
    set({ bindings })
    const overrides = Object.fromEntries(
      SHORTCUT_ACTIONS.filter((a) => bindings[a] !== DEFAULT_SHORTCUTS[a]).map((a) => [
        a,
        bindings[a],
      ]),
    )
    try {
      localStorage.setItem(KEY, JSON.stringify(overrides))
    } catch {
      // ignore
    }
  },
  reset() {
    set({ bindings: { ...DEFAULT_SHORTCUTS } })
    try {
      localStorage.removeItem(KEY)
    } catch {
      // ignore
    }
  },
}))

type Handler = (e: KeyboardEvent) => void
const handlers = new Map<ShortcutAction, Handler>()

export function onShortcut(action: ShortcutAction, handler: Handler): () => void {
  handlers.set(action, handler)
  return () => {
    if (handlers.get(action) === handler) handlers.delete(action)
  }
}

/** Dispatches a keydown to the bound action. Returns true when handled. */
export function dispatchShortcut(e: KeyboardEvent): boolean {
  const combo = comboFromEvent(e)
  const { bindings } = useShortcuts.getState()
  for (const action of SHORTCUT_ACTIONS) {
    if (bindings[action] !== combo) continue
    const h = handlers.get(action)
    if (!h) continue
    // Shift+Tab is only an AI shortcut inside the chat input – let normal focus moves happen.
    if (action === 'aiMode' && !(e.target as HTMLElement | null)?.closest?.('[data-ai-input]'))
      continue
    e.preventDefault()
    h(e)
    return true
  }
  return false
}
