import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useGameStore } from './gameStore'
import { addPlayTime, useSaveStore } from './saveStore'
import { useSettingsStore } from './settingsStore'
import { useUiStore } from './uiStore'

/** Spielzeit wird in diesem Takt gezählt (nur bei sichtbarem Tab und laufendem Spiel) */
const PLAY_TICK_MS = 1000
/** Zusätzlich so oft (Echtzeit) speichern, wenn sich das Spiel seitdem verändert hat */
const INTERVAL_SAVE_MS = 60_000
/** Fehler beim automatischen Speichern höchstens so oft melden */
const ERROR_TOAST_MS = 5 * 60_000

function canAutosave(): boolean {
  const { game } = useGameStore.getState()
  return (
    useSettingsStore.getState().autosave &&
    useSaveStore.getState().gameId !== null &&
    game.status === 'running' &&
    game.day > 0
  )
}

/**
 * Spielstände: Liste beim Start laden, Spielzeit zählen, automatisch speichern
 * (nach jedem Monatsabschluss und beim Verlassen/Verstecken des Tabs), Strg+S = sofort speichern.
 */
export function useAutosave(): void {
  const { t } = useTranslation()

  useEffect(() => {
    void useSaveStore.getState().init()
  }, [])

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible' && useSaveStore.getState().gameId) addPlayTime(PLAY_TICK_MS)
    }, PLAY_TICK_MS)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    let lastSavedGame: unknown = null
    let lastErrorAt = 0
    const save = () => {
      const game = useGameStore.getState().game
      void useSaveStore
        .getState()
        .autosave()
        .then((r) => {
          if (r.ok) {
            lastSavedGame = game
            return
          }
          // Still scheitern hieße: Der Spieler merkt erst beim Neuladen, dass nichts gespeichert wurde
          if (r.error !== 'storage' || Date.now() - lastErrorAt < ERROR_TOAST_MS) return
          lastErrorAt = Date.now()
          useUiStore.getState().showToast('error', t('saves.error.autosave'))
        })
    }
    const unsubscribe = useGameStore.subscribe((s, prev) => {
      if (s.game.reports.length > prev.game.reports.length && canAutosave()) save()
    })
    const timer = setInterval(() => {
      if (canAutosave() && useGameStore.getState().game !== lastSavedGame) save()
    }, INTERVAL_SAVE_MS)
    const onHide = () => {
      if (document.visibilityState === 'hidden' && canAutosave()) save()
    }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', onHide)
    return () => {
      unsubscribe()
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', onHide)
    }
  }, [t])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 's') return
      e.preventDefault()
      void useSaveStore
        .getState()
        .autosave()
        .then((r) => {
          const ui = useUiStore.getState()
          if (r.ok) ui.showToast('success', t('saves.quickSaved'))
          else ui.showToast('error', t(`saves.error.${r.error}`))
        })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [t])
}
