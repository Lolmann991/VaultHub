import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanCompanyName, DEFAULT_COMPANY_NAME } from '../../game/data/company'
import type { City } from '../../game/geo'
import { buildCable, buildDataCenter, buildMast, buildNode } from '../../game/network/build'
import { buildHome } from '../../game/network/homeBuild'
import { recomputeNetwork } from '../../game/network/topology'
import { createInitialState, SAVE_VERSION, type GameState } from '../../game/state'
import { advanceDays } from '../../game/tick'
import type { GameWorld } from '../../game/world'
import { createSaveFile, exportFileName, parseSaveText, readSave, saveFileText, SAVE_FORMAT } from '../format'
import { autosave, autosaveId, importSave, latestSave, loadSave, MAX_AUTOSAVES, saveToSlot } from '../manager'
import { MIGRATIONS } from '../migrations'
import { createMemoryBackend, requestPersistence } from '../storage'

const town: City = { id: 1, name: 'Kleinstadt', state: 'DE-NI', lat: 52.5, lon: 9.5, population: 40_000 }
const world: GameWorld = { cities: [town] }

function ok<T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> {
  if (!r.ok) throw new Error(JSON.stringify(r))
  return r as Extract<T, { ok: true }>
}

/** Spiel mit Mobilfunk und Heiminternet, 75 Tage gespielt (zwei Monatsberichte, Kunden, Nachrichten). */
function playedGame(): GameState {
  let s = createInitialState(7, 'Weserfunk')
  const dc = ok(buildDataCenter(s, { lat: 52.52, lon: 9.52 }))
  const node = ok(buildNode(dc.state, { lat: 52.51, lon: 9.51 }))
  const mast = ok(buildMast(node.state, { lat: town.lat, lon: town.lon }))
  s = ok(buildCable(mast.state, { kind: 'mast', id: mast.id }, { kind: 'node', id: node.id })).state
  s = ok(buildCable(s, { kind: 'node', id: node.id }, { kind: 'dataCenter', id: dc.id })).state
  const home = ok(buildHome(s, world, town.id, 'dsl', 1))
  s = ok(buildCable(home.state, { kind: 'home', id: home.id }, { kind: 'node', id: node.id })).state
  s = { ...s, network: recomputeNetwork(s.network, world) }
  return advanceDays(s, 75, world)
}

const slot = { id: 's1', name: 'Mein Spiel', auto: false, gameId: 'g1', savedAt: 1000, playSeconds: 60 }
const ctx = (gameId: string, now: number) => ({ gameId, now, playSeconds: 120 })

describe('Spielstand-Format', () => {
  it('übersteht Export und Import unverändert, und das Spiel läuft danach genauso weiter', () => {
    const s = playedGame()
    expect(s.reports.length).toBe(2)
    const back = ok(parseSaveText(saveFileText(createSaveFile(s, slot))))
    expect(back.file.state).toEqual(s)
    expect(back.file.meta).toMatchObject({
      ...slot,
      companyName: 'Weserfunk',
      day: s.day,
      saveVersion: SAVE_VERSION,
    })
    // gleicher Zufall, gleiche Kunden: Weiterspielen ab dem Spielstand = ununterbrochen weiterspielen
    expect(advanceDays(back.file.state, 40, world)).toEqual(advanceDays(s, 40, world))
  })

  it('erkennt fremde, kaputte und zu neue Dateien', () => {
    expect(parseSaveText('kein json')).toEqual({ ok: false, error: 'invalidJson' })
    expect(parseSaveText('{"hallo": 1}')).toEqual({ ok: false, error: 'notASave' })
    const file = createSaveFile(createInitialState(1), slot)
    expect(readSave({ ...file, state: { ...file.state, saveVersion: SAVE_VERSION + 1 } })).toEqual({
      ok: false,
      error: 'tooNew',
    })
    expect(readSave({ ...file, state: { ...file.state, money: 'viel' } })).toEqual({
      ok: false,
      error: 'corrupt',
    })
    const { network: _net, ...noNetwork } = file.state
    expect(readSave({ ...file, state: noNetwork })).toEqual({ ok: false, error: 'corrupt' })
    expect(readSave({ format: SAVE_FORMAT, state: { saveVersion: 0 } })).toEqual({
      ok: false,
      error: 'corrupt',
    })
  })

  it('migriert Spielstände der Version 1 (Meilenstein 7, ohne Firmenname)', () => {
    const { companyName: _name, ...v1 } = { ...playedGame(), saveVersion: 1 }
    const r = ok(readSave({ format: SAVE_FORMAT, meta: { id: 'alt', name: 'Alt' }, state: v1 }))
    expect(r.file.state.saveVersion).toBe(SAVE_VERSION)
    expect(r.file.state.companyName).toBe(DEFAULT_COMPANY_NAME)
    expect(r.file.meta).toMatchObject({ id: 'alt', name: 'Alt', auto: false, saveVersion: SAVE_VERSION })
    // für jede ältere Version gibt es eine Migration
    for (let v = 1; v < SAVE_VERSION; v++) expect(MIGRATIONS[v]).toBeTypeOf('function')
  })

  it('migriert Spielstände der Version 2 (Meilenstein 8, ohne Forschung)', () => {
    const v3 = playedGame()
    const { research: _r, ...rest } = v3
    const { tech: _t, ...net } = v3.network
    const v2 = {
      ...rest,
      saveVersion: 2,
      network: {
        ...net,
        masts: net.masts.map(({ upgrade: _u, ...m }) => m),
        dataCenters: net.dataCenters.map((d) => ({ ...d, level: 4 })),
      },
    }
    const r = ok(readSave({ format: SAVE_FORMAT, meta: {}, state: v2 }))
    expect(r.file.state.research.done).toEqual(['dataCenter4']) // vorhandene Stufe 4 bleibt erlaubt
    expect(r.file.state.research.queue).toEqual([])
    expect(r.file.state.network.tech.maxDataCenterLevel).toBe(4)
    expect(r.file.state.network.tech.mastGenerations).toEqual(['2G'])
    expect(r.file.state.network.masts[0]!.upgrade).toBeNull()
  })

  it('migriert Spielstände der Version 3 (Meilenstein 9, ohne Kredite)', () => {
    const v4 = playedGame()
    const { finance: _f, ...rest } = v4
    const v3 = { ...rest, saveVersion: 3, reports: v4.reports.map(({ debt: _d, ...r }) => r) }
    const r = ok(readSave({ format: SAVE_FORMAT, meta: {}, state: v3 }))
    expect(r.file.state.finance.loans).toEqual([])
    expect(r.file.state.finance.grants).toEqual([])
    expect(r.file.state.finance.subsidyYear).toBe(2027)
    expect(r.file.state.reports.every((rep) => rep.debt === 0)).toBe(true)
    expect(r.file.state.reports.length).toBe(v4.reports.length)
  })

  it('migriert Spielstände der Version 4 (Meilenstein 10, ohne Regionen)', () => {
    const { regions: _r, ...v4 } = { ...playedGame(), saveVersion: 4 }
    const r = ok(readSave({ format: SAVE_FORMAT, meta: {}, state: v4 }))
    expect(r.file.state.regions).toEqual({ phase: 'niedersachsen', unlockedDay: { niedersachsen: 0 } })
  })

  it('migriert Spielstände der Version 5 (Meilenstein 11, ohne Partner, Marketing, Ereignisse, Satelliten)', () => {
    const game = playedGame()
    const { partners: _p, marketing: _m, events: _e, ...rest } = game
    const { subsidyBonus: _b, ...finance } = game.finance
    const { satellites: _s, ...net } = game.network
    const { onlineSatellites: _o, satelliteSurface: _ss, ...derived } = net.derived
    const v5 = {
      ...rest,
      saveVersion: 5,
      finance,
      research: { ...game.research, done: ['mobile3g', 'mobile4g', 'mobile5g'] },
      network: { ...net, derived },
    }
    const r = ok(readSave({ format: SAVE_FORMAT, meta: {}, state: v5 }))
    const st = r.file.state
    expect(st.partners.contracts).toEqual([])
    expect(st.marketing.campaigns).toEqual([])
    expect(st.events.licenses).toEqual(['5G']) // wer 5G schon erforscht hat, behält es
    expect(st.events.lastDay).toBe(game.day)
    expect(st.network.tech.mastGenerations).toContain('5G')
    expect(st.network.satellites).toEqual([])
    expect(st.finance.subsidyBonus).toEqual({ broadband: 0, mobile: 0 })
  })

  it('migriert Spielstände der Version 6 (Meilenstein 12, ohne Automatik)', () => {
    const game = playedGame()
    const { automation: _a, ...rest } = game
    const { abroad: _ab, ...net } = game.network
    const { features: _f, ...tech } = net.tech
    const { managedHomes: _mh, ...derived } = net.derived
    const v6 = { ...rest, saveVersion: 6, network: { ...net, tech, derived } }
    const st = ok(readSave({ format: SAVE_FORMAT, meta: {}, state: v6 })).file.state
    expect(st.network.abroad).toEqual([])
    expect(st.network.tech.features).toEqual([])
    expect(st.network.derived.managedHomes).toEqual({})
    expect(st.automation.upgrade.budget).toBe(0)
    expect(st.automation.abroadDue).toBe(0)
  })

  it('migriert Spielstände der Version 7 (Meilenstein 13, ohne Börse und Sieg)', () => {
    const game = playedGame()
    const { equity: _e, victory: _v, ...rest } = game
    const { regionalPricing: _r, ...market } = game.market
    const { monthlyRate: _m, ...mobile } = game.mobile
    const v7 = { ...rest, saveVersion: 7, market, mobile }
    const st = ok(readSave({ format: SAVE_FORMAT, meta: {}, state: v7 })).file.state
    expect(st.equity.ownShares).toBe(st.equity.totalShares)
    expect(st.equity.listed).toBe(false)
    expect(st.victory).toBeNull()
    expect(st.market.regionalPricing).toBe(true)
    expect(st.mobile.monthlyRate).toEqual({})
  })

  it('Firmenname wird bereinigt, Dateiname enthält Firma und Monat', () => {
    expect(cleanCompanyName('  Weser   Funk ')).toBe('Weser Funk')
    expect(cleanCompanyName('   ')).toBe(DEFAULT_COMPANY_NAME)
    expect(cleanCompanyName('x'.repeat(50)).length).toBeLessThanOrEqual(32)
    expect(exportFileName({ companyName: 'Grüße & Söhne' }, 2027, 3)).toBe(
      'bussinessgame-gruesse-soehne-2027-03.json',
    )
  })
})

describe('Speicherplätze', () => {
  it('speichern, überschreiben, laden und löschen', async () => {
    const backend = createMemoryBackend()
    const s = playedGame()
    await saveToSlot(backend, createInitialState(1), { id: 'a', name: 'Anfang' }, ctx('g1', 10))
    await saveToSlot(backend, s, { id: 'b', name: 'Später' }, ctx('g1', 20))
    expect((await backend.list()).map((m) => m.name)).toEqual(['Später', 'Anfang'])
    await saveToSlot(backend, s, { id: 'a', name: 'Überschrieben' }, ctx('g1', 30))
    const list = await backend.list()
    expect(list.map((m) => m.id)).toEqual(['a', 'b'])
    expect(list[0]).toMatchObject({
      name: 'Überschrieben',
      day: s.day,
      money: Math.round(s.money),
      playSeconds: 120,
    })
    expect(ok(await loadSave(backend, 'a')).file.state).toEqual(s)
    await backend.remove('a')
    expect((await latestSave(backend))?.id).toBe('b')
    expect(await loadSave(backend, 'a')).toEqual({ ok: false, error: 'notASave' })
  })

  it('Autosave: ein Platz je Spiel, ältere Spiele fallen nach MAX_AUTOSAVES weg', async () => {
    const backend = createMemoryBackend()
    const s = createInitialState(1, 'Heidenetz')
    await saveToSlot(backend, s, { id: 'manual', name: 'Von Hand' }, ctx('g0', 1))
    await autosave(backend, s, ctx('g1', 2))
    await autosave(backend, s, ctx('g1', 3))
    expect((await backend.list()).filter((m) => m.auto)).toHaveLength(1)
    for (let i = 2; i <= MAX_AUTOSAVES + 2; i++) await autosave(backend, s, ctx(`g${i}`, 10 + i))
    const list = await backend.list()
    expect(list.filter((m) => m.auto)).toHaveLength(MAX_AUTOSAVES)
    expect(list.some((m) => m.id === autosaveId('g1'))).toBe(false) // ältestes Spiel weg
    expect(list.some((m) => m.id === 'manual')).toBe(true) // eigene Plätze bleiben
    expect(list[0]).toMatchObject({ auto: true, name: 'Heidenetz', gameId: `g${MAX_AUTOSAVES + 2}` })
  })

  it('Import legt einen neuen eigenen Platz an', async () => {
    const backend = createMemoryBackend()
    const s = playedGame()
    const text = saveFileText(createSaveFile(s, { ...slot, id: autosaveId('g1'), auto: true }))
    const r = ok(await importSave(backend, parseSaveText(text), { id: 'neu', now: 99 }))
    expect(r.file.meta).toMatchObject({ id: 'neu', auto: false, savedAt: 99, gameId: 'g1' })
    expect(ok(await loadSave(backend, 'neu')).file.state).toEqual(s)
    expect(await importSave(backend, parseSaveText('{}'), { id: 'x', now: 1 })).toEqual({
      ok: false,
      error: 'notASave',
    })
    expect((await backend.list()).map((m) => m.id)).toEqual(['neu'])
  })
})

describe('Dauerhafter Speicher', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('ohne Storage-API: unbekannt', async () => {
    vi.stubGlobal('navigator', {})
    expect(await requestPersistence(true)).toBeNull()
  })

  it('schon geschützt: keine Rückfrage', async () => {
    const persist = vi.fn(async () => true)
    vi.stubGlobal('navigator', { storage: { persisted: async () => true, persist } })
    expect(await requestPersistence(true)).toBe(true)
    expect(persist).not.toHaveBeenCalled()
  })

  it('fragt nur, wenn gewünscht, und meldet die Antwort', async () => {
    const persist = vi.fn(async () => false)
    vi.stubGlobal('navigator', { storage: { persisted: async () => false, persist } })
    expect(await requestPersistence(false)).toBe(false)
    expect(persist).not.toHaveBeenCalled()
    expect(await requestPersistence(true)).toBe(false)
    expect(persist).toHaveBeenCalledOnce()
  })
})
