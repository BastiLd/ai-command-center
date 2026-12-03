import '@fontsource-variable/inter'
import '@fontsource-variable/jetbrains-mono'
import 'virtual:acc-themes.css'
import './styles/index.css'
import './i18n'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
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

const params = new URLSearchParams(location.search)
const popout = params.get('popout')

const root = document.getElementById('root')
if (!root) throw new Error('#root missing')
createRoot(root).render(
  <StrictMode>
    {popout ? <PopoutShell appId={popout} input={params.get('input') ?? undefined} /> : <App />}
  </StrictMode>,
)
