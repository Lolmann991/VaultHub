import { create } from 'zustand'
import { dayToDate } from '../game/calendar'
import {
  exportFileName,
  parseSaveText,
  saveFileText,
  createSaveFile,
  type LoadResult,
  type SaveMeta,
} from '../save/format'
import { autosave, importSave, loadSave, MAX_MANUAL_SAVES, saveToSlot } from '../save/manager'
import {
  createBrowserBackend,
  createMemoryBackend,
  requestPersistence,
  type SaveBackend,
} from '../save/storage'
import { useGameStore } from './gameStore'

export type SaveError = 'tooMany' | 'storage' | 'noGame'
export type SaveResult = { ok: true; meta: SaveMeta } | { ok: false; error: SaveError }

interface SaveStore {
  /** Liste geladen (beim Start einmal aus IndexedDB) */
  ready: boolean
  /** false: Browser speichert nicht dauerhaft (Spielstände nur bis zum Neuladen) */
  persistent: boolean
  /**
   * Hat der Browser zugesagt, die Spielstände nicht von sich aus zu löschen? null = unbekannt (API fehlt).
   * Ohne Zusage darf er sie bei Speichermangel oder nach längerer Pause entfernen.
   */
  protectedStorage: boolean | null
  /** Dauerhaften Speicher anfragen (bei einer Nutzeraktion: Firefox fragt dann nach) */
  protectStorage: () => Promise<void>
  /** Alle Spielstände, neueste zuerst */
  saves: SaveMeta[]
  /** Kennung des laufenden Spiels; null = noch kein Spiel gestartet oder geladen */
  gameId: string | null
  lastSavedAt: number | null
  init: () => Promise<void>
  newGame: (companyName: string) => void
  saveAs: (name: string) => Promise<SaveResult>
  overwrite: (id: string) => Promise<SaveResult>
  /** Automatisch speichern (still; nur mit laufendem Spiel) */
  autosave: () => Promise<SaveResult>
  load: (id: string) => Promise<LoadResult>
  remove: (id: string) => Promise<void>
  exportSave: (id: string) => Promise<LoadResult>
  exportCurrent: () => void
  importFile: (file: File) => Promise<LoadResult>
}

let backend: SaveBackend = createMemoryBackend()
/** Gespielte Echtzeit des laufenden Spiels (ms), siehe useAutosave */
let playMs = 0
export const addPlayTime = (ms: number) => void (playMs += ms)
export const currentPlaySeconds = () => Math.round(playMs / 1000)

const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

/** Zufälliger Startwert für den Zufallsgenerator eines neuen Spiels */
const newSeed = () => Math.floor(Math.random() * 2 ** 31)

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export const useSaveStore = create<SaveStore>()((set, get) => {
  // Nur das Ergebnis der zuletzt gestarteten Abfrage zählt: sonst kann eine langsame, ältere Abfrage
  // (z. B. nach Löschen) die Liste nach einem schnelleren Import wieder auf den alten Stand setzen
  let refreshSeq = 0
  const refresh = async () => {
    const seq = ++refreshSeq
    const saves = await backend.list()
    if (seq === refreshSeq) set({ saves })
  }
  /** Gemeinsamer Ablauf für Speichern; Fehler der Ablage (z. B. Speicher voll) werden zu 'storage' */
  const run = async (write: (gameId: string) => Promise<SaveMeta>): Promise<SaveResult> => {
    const { gameId } = get()
    if (!gameId) return { ok: false, error: 'noGame' }
    try {
      const meta = await write(gameId)
      set({ lastSavedAt: meta.savedAt })
      await refresh()
      return { ok: true, meta }
    } catch (e) {
      console.error('Speichern fehlgeschlagen', e)
      return { ok: false, error: 'storage' }
    }
  }
  const ctx = (gameId: string) => ({ gameId, now: Date.now(), playSeconds: currentPlaySeconds() })

  return {
    ready: false,
    persistent: false,
    protectedStorage: null,
    protectStorage: async () => {
      if (!backend.persistent || get().protectedStorage) return
      set({ protectedStorage: await requestPersistence(true) })
    },
    saves: [],
    gameId: null,
    lastSavedAt: null,
    init: async () => {
      backend = await createBrowserBackend()
      try {
        await refresh()
      } catch (e) {
        console.error('Spielstände konnten nicht gelesen werden', e)
        backend = createMemoryBackend()
      }
      set({ ready: true, persistent: backend.persistent })
      // Chrome und Edge sagen dauerhaften Speicher oft ohne Rückfrage zu; Firefox fragt nach
      if (backend.persistent) set({ protectedStorage: await requestPersistence(true) })
    },
    newGame: (companyName) => {
      useGameStore.getState().startGame(newSeed(), companyName)
      playMs = 0
      set({ gameId: newId(), lastSavedAt: null })
      void get().protectStorage()
    },
    saveAs: (name) => {
      if (get().saves.filter((m) => !m.auto).length >= MAX_MANUAL_SAVES)
        return Promise.resolve({ ok: false, error: 'tooMany' })
      return run((gameId) =>
        saveToSlot(backend, useGameStore.getState().game, { id: newId(), name: name.trim() }, ctx(gameId)),
      )
    },
    overwrite: (id) => {
      const old = get().saves.find((m) => m.id === id && !m.auto)
      if (!old) return Promise.resolve({ ok: false, error: 'storage' })
      return run((gameId) => saveToSlot(backend, useGameStore.getState().game, old, ctx(gameId)))
    },
    autosave: () => run((gameId) => autosave(backend, useGameStore.getState().game, ctx(gameId))),
    load: async (id) => {
      const r = await loadSave(backend, id)
      if (r.ok) {
        useGameStore.getState().loadGame(r.file.state)
        playMs = r.file.meta.playSeconds * 1000
        set({ gameId: r.file.meta.gameId, lastSavedAt: r.file.meta.savedAt })
        void get().protectStorage()
      }
      return r
    },
    remove: async (id) => {
      await backend.remove(id)
      await refresh()
    },
    exportSave: async (id) => {
      const r = await loadSave(backend, id)
      if (r.ok) {
        const d = dayToDate(r.file.meta.day)
        download(exportFileName(r.file.meta, d.year, d.month), saveFileText(r.file))
      }
      return r
    },
    exportCurrent: () => {
      const game = useGameStore.getState().game
      const d = dayToDate(game.day)
      const file = createSaveFile(game, {
        id: 'export',
        name: game.companyName,
        auto: false,
        gameId: get().gameId ?? `seed-${game.seed}`,
        savedAt: Date.now(),
        playSeconds: currentPlaySeconds(),
      })
      download(exportFileName(file.meta, d.year, d.month), saveFileText(file))
    },
    importFile: async (file) => {
      let text: string
      try {
        text = await file.text()
      } catch {
        return { ok: false, error: 'invalidJson' }
      }
      try {
        const r = await importSave(backend, parseSaveText(text), { id: newId(), now: Date.now() })
        if (r.ok) await refresh()
        return r
      } catch (e) {
        console.error('Import fehlgeschlagen', e)
        return { ok: false, error: 'corrupt' }
      }
    },
  }
})
