import '@fontsource-variable/inter'
import '@fontsource-variable/jetbrains-mono'
import 'virtual:acc-themes.css'
import './styles/index.css'
import './i18n'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { EDITION } from './lib/edition'
import { syncDocumentWithSettings } from './os/settings'

document.documentElement.dataset.edition = EDITION
syncDocumentWithSettings()

const root = document.getElementById('root')
if (!root) throw new Error('#root missing')
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
