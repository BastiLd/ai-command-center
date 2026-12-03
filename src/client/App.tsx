import { useEffect } from 'react'
import { useLayouts } from './os/layouts'
import { requestPersistentStorage } from './os/persist'
import { useWindows } from './os/windows'
import { Backdrop } from './shell/Backdrop'
import { CommandPalette } from './shell/CommandPalette'
import { ConfirmDialog } from './shell/ConfirmDialog'
import { DesktopShell } from './shell/DesktopShell'
import { Dock } from './shell/Dock'
import { Toaster } from './shell/Toaster'
import { TopBar } from './shell/TopBar'
import { useGlobalShortcuts } from './shell/useGlobalShortcuts'

export function App() {
  useGlobalShortcuts()
  useEffect(() => {
    void useWindows.getState().hydrate()
    void useLayouts.getState().load()
    void requestPersistentStorage()
  }, [])

  return (
    <>
      <Backdrop />
      <div className="relative z-10 flex h-full flex-col">
        <TopBar />
        <div className="relative min-h-0 flex-1">
          <DesktopShell className="absolute inset-0 bottom-[calc(var(--dock-height)+12px)]" />
          <Dock />
        </div>
      </div>
      <CommandPalette />
      <ConfirmDialog />
      <Toaster />
    </>
  )
}
