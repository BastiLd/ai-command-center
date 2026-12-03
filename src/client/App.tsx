import { Backdrop } from './shell/Backdrop'
import { DesktopShell } from './shell/DesktopShell'
import { TopBar } from './shell/TopBar'

export function App() {
  return (
    <>
      <Backdrop />
      <div className="relative z-10 flex h-full flex-col">
        <TopBar />
        <DesktopShell />
      </div>
    </>
  )
}
