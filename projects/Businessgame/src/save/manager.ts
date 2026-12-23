import type { GameState } from '../game/state'
import { createSaveFile, readSave, type LoadResult, type SaveMeta } from './format'
import type { SaveBackend } from './storage'

/** So viele automatische Spielstände (verschiedener Spiele) bleiben erhalten */
export const MAX_AUTOSAVES = 10
/** Höchstzahl eigener Speicherplätze */
export const MAX_MANUAL_SAVES = 20

export const autosaveId = (gameId: string) => `auto-${gameId}`

export interface SaveContext {
  gameId: string
  playSeconds: number
  /** Echtzeit in ms (vom Aufrufer, damit die Logik testbar bleibt) */
  now: number
}

/** Speichert in einen eigenen Platz: neu (id) oder überschreiben (id eines vorhandenen Platzes). */
export async function saveToSlot(
  backend: SaveBackend,
  state: GameState,
  slot: { id: string; name: string },
  ctx: SaveContext,
): Promise<SaveMeta> {
  const file = createSaveFile(state, {
    ...slot,
    auto: false,
    gameId: ctx.gameId,
    savedAt: ctx.now,
    playSeconds: ctx.playSeconds,
  })
  await backend.write(file)
  return file.meta
}

/** Automatisch speichern: ein Platz je Spiel; ältere Spiele über MAX_AUTOSAVES fallen weg. */
export async function autosave(backend: SaveBackend, state: GameState, ctx: SaveContext): Promise<SaveMeta> {
  const file = createSaveFile(state, {
    id: autosaveId(ctx.gameId),
    name: state.companyName,
    auto: true,
    gameId: ctx.gameId,
    savedAt: ctx.now,
    playSeconds: ctx.playSeconds,
  })
  await backend.write(file)
  const autos = (await backend.list()).filter((m) => m.auto)
  for (const old of autos.slice(MAX_AUTOSAVES)) await backend.remove(old.id)
  return file.meta
}

/** Lädt, prüft und migriert einen Spielstand. */
export async function loadSave(backend: SaveBackend, id: string): Promise<LoadResult> {
  const raw = await backend.read(id)
  if (raw === undefined) return { ok: false, error: 'notASave' }
  return readSave(raw)
}

/** Übernimmt eine (geprüfte) Import-Datei als neuen eigenen Platz. */
export async function importSave(
  backend: SaveBackend,
  result: LoadResult,
  slot: { id: string; now: number },
): Promise<LoadResult> {
  if (!result.ok) return result
  const meta: SaveMeta = { ...result.file.meta, id: slot.id, auto: false, savedAt: slot.now }
  const file = { ...result.file, meta }
  await backend.write(file)
  return { ok: true, file }
}

/** Neuester Spielstand (für „Weiterspielen“) */
export async function latestSave(backend: SaveBackend): Promise<SaveMeta | undefined> {
  return (await backend.list())[0]
}
