import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface SettingsStore {
  /** Monatsbericht nach jedem Abschluss automatisch als Papier anzeigen */
  showReports: boolean
  /** Spiel anhalten, wenn ein Monatsbericht erscheint */
  pauseOnReport: boolean
  /** Nach jedem Monatsabschluss und beim Verlassen des Tabs automatisch speichern */
  autosave: boolean
  set: (patch: Partial<Pick<SettingsStore, 'showReports' | 'pauseOnReport' | 'autosave'>>) => void
}

/** Einstellungen, gespeichert im localStorage (siehe Technik-Konzept, Abschnitt 5). */
export const useSettingsStore = create<SettingsStore>()(
  persist(
    (set) => ({
      showReports: true,
      pauseOnReport: false,
      autosave: true,
      set: (patch) => set(patch),
    }),
    { name: 'bussinessgame-settings', version: 1 },
  ),
)
