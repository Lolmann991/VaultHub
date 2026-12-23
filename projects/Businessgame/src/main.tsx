import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './i18n'
import './index.css'
import App from './App'
import { globeView } from './globe/globeView'
import { useGameStore } from './store/gameStore'
import { useGeoStore } from './store/geoStore'
import { useSaveStore } from './store/saveStore'
import { useSettingsStore } from './store/settingsStore'
import { useUiStore } from './store/uiStore'

// Nur im Entwicklungsmodus: Stores für Tests und Debugging erreichbar machen (window.__stores)
if (import.meta.env.DEV) {
  Object.assign(window, {
    __stores: {
      game: useGameStore,
      ui: useUiStore,
      save: useSaveStore,
      settings: useSettingsStore,
      geo: useGeoStore,
    },
    __globeView: globeView,
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
