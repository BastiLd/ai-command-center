import { useEffect } from 'react'
import { useLayouts } from './os/layouts'
import { requestPersistentStorage } from './os/persist'
import { useWindows } from './os/windows'
import { Backdrop } from './shell/Backdrop'
import { CommandPalette } from './shell/CommandPalette'
import { ConfirmDialog } from './shell/ConfirmDialog'
import { Toaster } from './shell/Toaster'
import { ShellRouter } from './shell/Shells'
import { ShellSwitcher } from './shell/ShellSwitcher'
import { TopBar } from './shell/TopBar'
import { TopBarExtras } from './shell/TopBarExtras'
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
        <TopBar slots={{ left: <ShellSwitcher />, right: <TopBarExtras /> }} />
        <ShellRouter />
      </div>
      <CommandPalette />
      <ConfirmDialog />
      <Toaster />
    </>
  )
}
