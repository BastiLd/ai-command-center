import { useEffect } from 'react'
import { notify } from '@/client/os/notify'
import { useSettings } from '@/client/os/settings'
import { useShell } from '@/client/os/shell'
import { dispatchShortcut, onShortcut } from '@/client/os/shortcuts'
import { i18n } from '@/client/i18n'
import { useWindows } from '@/client/os/windows'
import { usePalette } from './CommandPalette'

function activeId(): string | undefined {
  const s = useWindows.getState()
  return [...s.focusOrder].reverse().find((id) => {
    const w = s.windows.find((x) => x.id === id)
    return w && w.workspace === s.active && !w.minimized
  })
}

/** Global keyboard handling for the window manager and palette. */
export function useGlobalShortcuts() {
  useEffect(() => {
    const w = () => useWindows.getState()
    const withActive = (fn: (id: string) => void) => () => {
      const id = activeId()
      if (id) fn(id)
    }
    const offs = [
      onShortcut('palette', () => usePalette.getState().toggle()),
      onShortcut(
        'snapLeft',
        withActive((id) => w().snapTo(id, 'left')),
      ),
      onShortcut(
        'snapRight',
        withActive((id) => w().snapTo(id, 'right')),
      ),
      onShortcut(
        'maximize',
        withActive((id) => w().toggleMaximize(id)),
      ),
      onShortcut(
        'minimize',
        withActive((id) => w().minimize(id)),
      ),
      onShortcut(
        'closeWindow',
        withActive((id) => w().close(id)),
      ),
      onShortcut('cycleWindows', () => w().cycleFocus(1)),
      onShortcut('toggleTiling', () => w().toggleTiling()),
      onShortcut('workspace1', () => w().setWorkspace(0)),
      onShortcut('workspace2', () => w().setWorkspace(1)),
      onShortcut('workspace3', () => w().setWorkspace(2)),
      onShortcut('workspace4', () => w().setWorkspace(3)),
      onShortcut('shellNext', () => useShell.getState().next()),
      onShortcut('presentation', () => {
        const on = !useSettings.getState().presentation
        useSettings.getState().setPresentation(on)
        if (!on) notify({ kind: 'info', title: i18n.t('presentation.off') }, 1500)
      }),
    ]
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return
      dispatchShortcut(e)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      offs.forEach((off) => off())
    }
  }, [])
}
