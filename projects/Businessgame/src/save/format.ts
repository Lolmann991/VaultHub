import { SAVE_VERSION, type GameState } from '../game/state'
import { isGameState, migrateState } from './migrations'

/** Kennung in jeder Spielstand-Datei, damit ein Import fremde JSON-Dateien erkennt. */
export const SAVE_FORMAT = 'bussinessgame-save'

/** Kurzinfo zu einem Spielstand – für die Liste, ohne den ganzen Spielstand zu laden. */
export interface SaveMeta {
  id: string
  /** Name des Speicherplatzes */
  name: string
  companyName: string
  /** Automatisch gespeichert (eigener Platz je Spiel) */
  auto: boolean
  /** Kennung des Spiels: bleibt über alle Speicherstände eines Spiels gleich */
  gameId: string
  /** Echtzeit der Speicherung (ms seit 1970) */
  savedAt: number
  /** Spieltag (für das Spieldatum) */
  day: number
  money: number
  /** Gespielte Echtzeit in Sekunden */
  playSeconds: number
  saveVersion: number
}

export interface SaveFile {
  format: typeof SAVE_FORMAT
  meta: SaveMeta
  state: GameState
}

export type SaveSlotInfo = Pick<SaveMeta, 'id' | 'name' | 'auto' | 'gameId' | 'savedAt' | 'playSeconds'>

export function createSaveFile(state: GameState, slot: SaveSlotInfo): SaveFile {
  return {
    format: SAVE_FORMAT,
    meta: {
      ...slot,
      companyName: state.companyName,
      day: state.day,
      money: Math.round(state.money),
      saveVersion: state.saveVersion,
    },
    state,
  }
}

export type LoadError = 'invalidJson' | 'notASave' | 'tooNew' | 'corrupt'
export type LoadResult = { ok: true; file: SaveFile } | { ok: false; error: LoadError }

const isObj = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x)
const str = (x: unknown, fallback: string) => (typeof x === 'string' && x ? x : fallback)
const num = (x: unknown, fallback: number) => (typeof x === 'number' && Number.isFinite(x) ? x : fallback)

/**
 * Prüft und migriert einen gelesenen Spielstand (aus IndexedDB oder einer Import-Datei).
 * Die Kurzinfo wird aus dem Spielstand neu berechnet, damit sie immer zum Inhalt passt.
 */
export function readSave(raw: unknown): LoadResult {
  if (!isObj(raw) || raw.format !== SAVE_FORMAT || !isObj(raw.state)) return { ok: false, error: 'notASave' }
  const version = raw.state.saveVersion
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1)
    return { ok: false, error: 'corrupt' }
  if (version > SAVE_VERSION) return { ok: false, error: 'tooNew' }
  let state: unknown
  try {
    state = migrateState(raw.state as Record<string, unknown> & { saveVersion: number })
  } catch {
    return { ok: false, error: 'corrupt' }
  }
  if (!isGameState(state)) return { ok: false, error: 'corrupt' }
  const m = isObj(raw.meta) ? raw.meta : {}
  return {
    ok: true,
    file: createSaveFile(state, {
      id: str(m.id, 'import'),
      name: str(m.name, state.companyName),
      auto: m.auto === true,
      gameId: str(m.gameId, `seed-${state.seed}`),
      savedAt: num(m.savedAt, 0),
      playSeconds: num(m.playSeconds, 0),
    }),
  }
}

/** Liest eine Export-Datei (Text). */
export function parseSaveText(text: string): LoadResult {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: 'invalidJson' }
  }
  return readSave(raw)
}

/** Text für den Export (eingerückt, damit die Datei lesbar bleibt). */
export function saveFileText(file: SaveFile): string {
  return JSON.stringify(file, null, 1)
}

/** Dateiname für den Export, z. B. „bussinessgame-weserfunk-2027-06.json“ */
export function exportFileName(meta: Pick<SaveMeta, 'companyName'>, year: number, month: number): string {
  const slug =
    meta.companyName
      .toLowerCase()
      .replace(/ä/g, 'ae')
      .replace(/ö/g, 'oe')
      .replace(/ü/g, 'ue')
      .replace(/ß/g, 'ss')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'spiel'
  return `bussinessgame-${slug}-${year}-${String(month).padStart(2, '0')}.json`
}
