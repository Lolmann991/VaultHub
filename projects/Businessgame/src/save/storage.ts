import { createStore, del, entries, get, set, type UseStore } from 'idb-keyval'
import type { SaveFile, SaveMeta } from './format'

/**
 * Ablage für Spielstände. Kurzinfos und Spielstände liegen getrennt, damit die Liste schnell lädt.
 * Im Browser: IndexedDB. In Tests (und falls IndexedDB fehlt): im Arbeitsspeicher.
 */
export interface SaveBackend {
  /** Alle Kurzinfos, neueste zuerst */
  list(): Promise<SaveMeta[]>
  /** Roh gelesener Spielstand (vor Prüfung/Migration) */
  read(id: string): Promise<unknown>
  write(file: SaveFile): Promise<void>
  remove(id: string): Promise<void>
  /** false = nur im Arbeitsspeicher, geht beim Neuladen verloren */
  persistent: boolean
}

const byNewest = (a: SaveMeta, b: SaveMeta) => b.savedAt - a.savedAt

export function createMemoryBackend(): SaveBackend {
  const files = new Map<string, string>()
  return {
    persistent: false,
    list: async () => [...files.values()].map((t) => (JSON.parse(t) as SaveFile).meta).sort(byNewest),
    read: async (id) => {
      const t = files.get(id)
      return t === undefined ? undefined : JSON.parse(t)
    },
    // Als Text kopieren, damit spätere Änderungen am Objekt den Spielstand nicht verändern (wie in IndexedDB)
    write: async (file) => void files.set(file.meta.id, JSON.stringify(file)),
    remove: async (id) => void files.delete(id),
  }
}

export function createIdbBackend(): SaveBackend {
  const metaStore: UseStore = createStore('bussinessgame-meta', 'meta')
  const dataStore: UseStore = createStore('bussinessgame-saves', 'saves')
  return {
    persistent: true,
    list: async () => (await entries<string, SaveMeta>(metaStore)).map(([, m]) => m).sort(byNewest),
    read: (id) => get(id, dataStore),
    write: async (file) => {
      // erst der Spielstand, dann die Kurzinfo: eine Kurzinfo ohne Spielstand gibt es so nie
      await set(file.meta.id, file, dataStore)
      await set(file.meta.id, file.meta, metaStore)
    },
    remove: async (id) => {
      await del(id, metaStore)
      await del(id, dataStore)
    },
  }
}

/** IndexedDB, wenn der Browser sie anbietet (nicht z. B. in manchen privaten Fenstern). */
export async function createBrowserBackend(): Promise<SaveBackend> {
  if (typeof indexedDB === 'undefined') return createMemoryBackend()
  const idb = createIdbBackend()
  try {
    await idb.list()
    return idb
  } catch {
    return createMemoryBackend()
  }
}

/**
 * Bittet den Browser, die Spielstände dauerhaft zu behalten (Storage API). Ohne diese Zusage darf er sie bei
 * Speichermangel oder nach längerer Pause löschen. true = geschützt, false = abgelehnt, null = nicht verfügbar.
 */
export async function requestPersistence(ask: boolean): Promise<boolean | null> {
  const storage = typeof navigator === 'undefined' ? undefined : navigator.storage
  if (!storage?.persisted) return null
  try {
    if (await storage.persisted()) return true
    if (!ask || !storage.persist) return false
    return await storage.persist()
  } catch {
    return null
  }
}
