import { useTranslation } from 'react-i18next'
import { ChatPanel } from '@/client/ai/ChatPanel'
import { COMPACT_QUERY, useMediaQuery } from '@/client/lib/useMediaQuery'
import { useShell } from '@/client/os/shell'
import { ControlCenter } from './ControlCenter'
import { DesktopShell } from './DesktopShell'
import { Dock } from './Dock'
import './widgets/core'
import './widgets/data'

const DOCK_INSET = 'bottom-[calc(var(--dock-height)+12px)]'

/** One OS state, four projections (decisions: Desktop, Kontrollzentrum, Hybrid, KI-Chat). */
export function ShellRouter() {
  const mode = useShell((s) => s.mode)
  const compact = useMediaQuery(COMPACT_QUERY)
  // phones: desktop and hybrid fall back to the control-center view with stacked windows
  const effective = compact && (mode === 'desktop' || mode === 'hybrid') ? 'control' : mode
  return (
    <div
      className="relative min-h-0 flex-1"
      data-shell={effective}
      style={{ viewTransitionName: 'shell' }}
    >
      {effective === 'desktop' && <DesktopShell className={`absolute inset-0 ${DOCK_INSET}`} />}
      {effective === 'control' && <ControlShell />}
      {effective === 'hybrid' && <HybridShell />}
      {effective === 'chat' && <ChatShell />}
      <Dock />
    </div>
  )
}

function ControlShell() {
  return (
    <>
      <div className={`absolute inset-0 ${DOCK_INSET} overflow-y-auto p-3 sm:p-6`}>
        <div className="glass mx-auto max-w-3xl rounded-panel border border-line-subtle p-3 sm:p-4">
          <ControlCenter />
        </div>
      </div>
      {/* windows opened from widgets float above (stacked on phones) */}
      <DesktopShell
        className={`pointer-events-none absolute inset-0 ${DOCK_INSET} [&_section]:pointer-events-auto`}
        hideEmpty
      />
    </>
  )
}

function HybridShell() {
  return (
    <div className={`absolute inset-0 ${DOCK_INSET} flex`}>
      <aside className="glass w-[min(360px,40vw)] flex-none overflow-y-auto border-r border-line-subtle p-3">
        <ControlCenter rail />
      </aside>
      <DesktopShell className="relative min-w-0 flex-1" />
    </div>
  )
}

function ChatShell() {
  const { t } = useTranslation()
  return (
    <div className={`absolute inset-0 ${DOCK_INSET} flex`}>
      <aside
        className="flex w-[min(440px,45vw)] flex-none flex-col border-r border-line-subtle bg-surface-1"
        aria-label={t('shell.modes.chat')}
      >
        <ChatPanel />
      </aside>
      <DesktopShell className="relative min-w-0 flex-1" />
    </div>
  )
}
