import '@fontsource-variable/inter'
import '@fontsource-variable/jetbrains-mono'
import 'virtual:acc-themes.css'
import './styles/index.css'
import './i18n'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { AuthGate } from './auth/AuthGate'
import { EDITION } from './lib/edition'
import { registerCoreCommands } from './os/core-commands'
import { registerInputCommands } from './tools/input-commands'
import { syncDocumentWithSettings, watchSettingsFromOtherWindows } from './os/settings'
import { PopoutShell } from './shell/PopoutShell'
import { applyCustom, loadCustom } from './theme/custom'

document.documentElement.dataset.edition = EDITION
syncDocumentWithSettings()
applyCustom(loadCustom())
watchSettingsFromOtherWindows()
registerCoreCommands()
registerInputCommands()

// service worker (production builds only): offline shell + push
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true }))
}

const params = new URLSearchParams(location.search)
const popout = params.get('popout')

const root = document.getElementById('root')
if (!root) throw new Error('#root missing')
createRoot(root).render(
  <StrictMode>
    <AuthGate>
      {popout ? <PopoutShell appId={popout} input={params.get('input') ?? undefined} /> : <App />}
    </AuthGate>
  </StrictMode>,
)
