import { describe, expect, it } from 'vitest'
import { COUNTRY_DATA } from '../data/countries.generated'
import { isCityUnlocked, nextPhase, phaseOfArea, REGION_SETTINGS } from '../data/regions'
import type { City } from '../geo'
import { createMarketState, priceIndexFor } from '../market'
import { buildCable, buildDataCenter, buildMast, buildNode } from '../network/build'
import { mastGrid } from '../network/coverage'
import { buildHome } from '../network/homeBuild'
import { recomputeNetwork } from '../network/topology'
import { advanceRegions, regionSupply, worldCovers } from '../regions'
import { createInitialState, type GameState } from '../state'
import { advanceDays } from '../tick'
import type { GameWorld } from '../world'

const ni: City = { id: 1, name: 'Nordstadt', state: 'DE-NI', lat: 52.5, lon: 9.5, population: 20_000 }
const ni2: City = { id: 2, name: 'Südort', state: 'DE-NI', lat: 52.0, lon: 10.2, population: 2_000 }
const by: City = { id: 3, name: 'Bergstadt', state: 'DE-BY', lat: 48.5, lon: 11.5, population: 50_000 }
const fr: City = { id: 4, name: 'Ville', state: 'FR', lat: 48.8, lon: 2.3, population: 100_000 }
const us: City = { id: 5, name: 'Town', state: 'US', lat: 40.7, lon: -74, population: 100_000 }
const world: GameWorld = { cities: [ni, ni2, by, fr, us] }

function ok<T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> {
  if (!r.ok) throw new Error(JSON.stringify(r))
  return r as Extract<T, { ok: true }>
}

/** Mast, Knoten, Ortsnetz (100 %) und Rechenzentrum in einer Stadt, alles angeschlossen. */
function supplyCity(s: GameState, city: City): GameState {
  const rich = { ...s, money: 1e9 }
  const dc = ok(buildDataCenter(rich, { lat: city.lat + 0.01, lon: city.lon }))
  const node = ok(buildNode(dc.state, { lat: city.lat, lon: city.lon + 0.01 }))
  const mast = ok(buildMast(node.state, { lat: city.lat, lon: city.lon }))
  let t = ok(buildCable(mast.state, { kind: 'mast', id: mast.id }, { kind: 'node', id: node.id })).state
  t = ok(buildCable(t, { kind: 'node', id: node.id }, { kind: 'dataCenter', id: dc.id })).state
  const home = ok(buildHome(t, world, city.id, 'dsl', 1))
  return ok(buildCable(home.state, { kind: 'home', id: home.id }, { kind: 'dataCenter', id: dc.id })).state
}

describe('Regionen', () => {
  it('ordnet Gebiete den Phasen zu', () => {
    expect(phaseOfArea('DE-NI')).toBe('niedersachsen')
    expect(phaseOfArea('DE-BY')).toBe('deutschland')
    expect(phaseOfArea('FR')).toBe('europa')
    expect(phaseOfArea('US')).toBe('welt')
    expect(phaseOfArea('ZZ')).toBe('welt')
    expect(isCityUnlocked(by, 'niedersachsen')).toBe(false)
    expect(isCityUnlocked(by, 'deutschland')).toBe(true)
    expect(isCityUnlocked(ni, 'welt')).toBe(true)
    expect(isCityUnlocked(fr, 'deutschland')).toBe(false)
    expect(nextPhase('europa')).toBe('welt')
    expect(nextPhase('welt')).toBeNull()
  })

  it('Preisindex je Land aus der Kaufkraft, Abweichungen im Spielstand haben Vorrang', () => {
    const m = createMarketState()
    expect(priceIndexFor(m, 'DE')).toBe(1)
    expect(priceIndexFor(m, 'IN')).toBe(COUNTRY_DATA.IN!.priceIndex)
    expect(priceIndexFor(m, 'IN')).toBeLessThan(0.5)
    expect(priceIndexFor({ priceIndex: { IN: 0.9 }, regionalPricing: true }, 'IN')).toBe(0.9)
    expect(priceIndexFor(m, 'ZZ')).toBe(1)
  })

  it('Versorgung zählt nur Einwohner mit Mobilfunk UND Heiminternet', () => {
    let s = createInitialState(1)
    s = { ...s, network: recomputeNetwork(s.network, world) }
    expect(regionSupply(s, world)).toMatchObject({ population: 22_000, supplied: 0, share: 0 })
    s = supplyCity(s, ni)
    s = advanceDays(s, 60, world) // alles fertig gebaut
    const sup = regionSupply(s, world, 'niedersachsen')
    expect(sup.population).toBe(22_000)
    expect(sup.supplied).toBeGreaterThan(0)
    expect(sup.internet).toBe(20_000)
    expect(sup.supplied).toBeLessThanOrEqual(sup.mobile)
  })

  it('schaltet die nächste Phase ab 90 % frei – mit Nachricht und Tag', () => {
    let s = supplyCity(createInitialState(1), ni)
    s = advanceDays(s, 60, world)
    const share = regionSupply(s, world, 'niedersachsen').share
    expect(share).toBeGreaterThanOrEqual(REGION_SETTINGS.unlockShare)
    expect(s.regions.phase).toBe('deutschland')
    expect(s.regions.unlockedDay.deutschland).toBeGreaterThan(0)
    expect(s.messages.some((m) => m.key === 'regionUnlocked' && m.params?.phase === 'deutschland')).toBe(true)
    // Deutschland ist noch nicht versorgt (Bergstadt fehlt): keine weitere Freischaltung
    expect(advanceRegions(s, world)).toBe(s)
  })

  it('wartet, bis die Städte der Phase geladen sind', () => {
    let s = supplyCity(createInitialState(1), ni)
    s = advanceDays(s, 60, { ...world, loadedPhase: 'niedersachsen' })
    expect(s.regions.phase).toBe('deutschland')
    const partial: GameWorld = { cities: [ni, ni2, by], loadedPhase: 'deutschland' }
    expect(worldCovers(partial, 'europa')).toBe(false)
    const europe = { ...s, regions: { ...s.regions, phase: 'europa' as const } }
    expect(advanceRegions(europe, partial)).toBe(europe)
  })

  it('Mast-Raster findet alle Masten in Reichweite', () => {
    const masts = [
      { id: 1, lat: 52.5, lon: 9.5, generation: '2G' as const, buildDaysLeft: 0, upgrade: null },
      { id: 2, lat: 52.9, lon: 10.1, generation: '2G' as const, buildDaysLeft: 0, upgrade: null },
      { id: 3, lat: 40.7, lon: -74, generation: '2G' as const, buildDaysLeft: 0, upgrade: null },
    ]
    const grid = mastGrid(masts)
    expect(
      grid
        .near(ni)
        .map((m) => m.id)
        .sort(),
    ).toEqual([1, 2])
    expect(grid.near(us).map((m) => m.id)).toEqual([3])
    expect(grid.near(fr)).toEqual([])
  })
})
