import { lazy, Suspense, useEffect } from 'react'
import { useGeoStore } from './store/geoStore'
import { useUiStore } from './store/uiStore'
import { useAutosave } from './store/useAutosave'
import { useGameHotkeys, useGameLoop } from './store/useGameLoop'
import { Credits } from './ui/common/Credits'
import { ToastView } from './ui/common/ToastView'
import { PaperDesk } from './ui/paper/PaperDesk'
import { AppDock } from './ui/tablet/AppDock'
import { AppWindow } from './ui/tablet/AppWindow'
import { InfoPanel } from './ui/tablet/InfoPanel'
import { MapViewSwitch } from './ui/tablet/MapViewSwitch'
import { ToolHint } from './ui/tablet/ToolHint'
import { TopBar } from './ui/tablet/TopBar'

// Three.js ist groß: der Globus wird als eigener Chunk nachgeladen
const GlobeScene = lazy(() => import('./globe/GlobeScene'))

export default function App() {
  useGameLoop()
  useGameHotkeys()
  useAutosave()
  const loadGeo = useGeoStore((s) => s.load)
  useEffect(() => loadGeo(), [loadGeo])
  const appOpen = useUiStore((s) => s.openApp !== null)

  return (
    <div className="relative h-full w-full select-none">
      {/* Ebene 1: Planet */}
      <Suspense fallback={null}>
        <GlobeScene />
      </Suspense>

      {/* Ebene 2: UI-Overlay (Tablet + Papier) */}
      <div className="pointer-events-none absolute inset-0 flex flex-col gap-4 p-4">
        <TopBar />
        <div className="absolute top-24 left-1/2 -translate-x-1/2">
          <ToastView />
        </div>
        <div className="flex min-h-0 flex-1 items-start justify-between gap-4">
          <AppWindow />
          <div className="ml-auto">
            <PaperDesk />
          </div>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-4">
          <div>{!appOpen && <InfoPanel />}</div>
          <div className="flex flex-col items-center gap-2">
            <ToolHint />
            <AppDock />
          </div>
          <div className="mb-5 min-w-0">
            <MapViewSwitch />
          </div>
        </div>
        <div className="absolute right-4 bottom-1">
          <Credits />
        </div>
      </div>
    </div>
  )
}
