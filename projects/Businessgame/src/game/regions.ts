/**
 * Regionen und Spielphasen: Versorgungsgrad der aktuellen Region und Freischaltung der nächsten
 * (konzept/02-spielfunktionen.md, Abschnitt 2.2). Reine Funktionen.
 */
import { isCityUnlocked, nextPhase, phaseIndex, REGION_SETTINGS, type RegionPhase } from './data/regions'
import type { City } from './geo'
import { addMessage } from './messages'
import type { NetworkState } from './network/types'
import type { GameState } from './state'
import type { GameWorld } from './world'

export interface RegionState {
  /** Aktuelle Phase: bis zu dieser Region darf gebaut werden */
  phase: RegionPhase
  /** Spieltag der Freischaltung je Phase */
  unlockedDay: Partial<Record<RegionPhase, number>>
}

export function createRegionState(): RegionState {
  return { phase: 'niedersachsen', unlockedDay: { niedersachsen: 0 } }
}

export interface SupplyStats {
  /** Einwohner aller spielbaren Städte der Region */
  population: number
  /** Davon mit Mobilfunk */
  mobile: number
  /** Davon mit Heiminternet (fertiges, angeschlossenes Ortsnetz × Ausbaugrad) */
  internet: number
  /** Davon mit beidem (zählt für die Freischaltung) */
  supplied: number
  /** supplied / population (0 ohne Einwohner) */
  share: number
}

/** Anteile einer Stadt mit Mobilfunk bzw. Heiminternet (0–1). */
export function citySupply(net: NetworkState, cityId: number): { mobile: number; internet: number } {
  const mobile = net.derived.cityCoverage[cityId] ?? 0
  const area = net.homes.find((h) => h.cityId === cityId)
  const own = area && area.buildDaysLeft === 0 && net.derived.onlineHomes.includes(area.id) ? area.degree : 0
  const internet = Math.max(own, net.derived.managedHomes?.[cityId]?.degree ?? 0)
  return { mobile, internet }
}

/** Versorgung aller Städte, für die `inRegion` gilt. */
export function supplyOf(
  net: NetworkState,
  cities: readonly City[],
  inRegion: (c: City) => boolean,
): SupplyStats {
  const online = new Set(net.derived.onlineHomes)
  const homeByCity = new Map(net.homes.map((h) => [h.cityId, h]))
  const managed = net.derived.managedHomes ?? {}
  let population = 0
  let mobile = 0
  let internet = 0
  let supplied = 0
  for (const city of cities) {
    if (!inRegion(city)) continue
    population += city.population
    const m = net.derived.cityCoverage[city.id] ?? 0
    const area = homeByCity.get(city.id)
    const own = area && area.buildDaysLeft === 0 && online.has(area.id) ? area.degree : 0
    const i = Math.max(own, managed[city.id]?.degree ?? 0)
    mobile += city.population * m
    internet += city.population * i
    supplied += city.population * Math.min(m, i)
  }
  return {
    population,
    mobile: Math.round(mobile),
    internet: Math.round(internet),
    supplied: Math.round(supplied),
    share: population > 0 ? supplied / population : 0,
  }
}

/** Versorgung der Region einer Phase (alle bis dahin freigeschalteten Gebiete zusammen). */
export function regionSupply(state: GameState, world: GameWorld, phase = state.regions.phase): SupplyStats {
  return supplyOf(state.network, world.cities, (c) => isCityUnlocked(c, phase))
}

/**
 * Täglich: Ist die aktuelle Region ausreichend versorgt, wird die nächste Phase freigeschaltet.
 * Nur wenn die Weltdaten der aktuellen Phase vollständig geladen sind (sonst stimmt der Anteil nicht).
 */
export function advanceRegions(state: GameState, world: GameWorld): GameState {
  const { phase } = state.regions
  const next = nextPhase(phase)
  if (!next || !worldCovers(world, phase)) return state
  if (regionSupply(state, world, phase).share < REGION_SETTINGS.unlockShare) return state
  const unlocked: GameState = {
    ...state,
    regions: { phase: next, unlockedDay: { ...state.regions.unlockedDay, [next]: state.day } },
  }
  return addMessage(unlocked, 'success', 'regionUnlocked', { phase: next, previous: phase })
}

/** Enthalten die Weltdaten alle Städte bis zu dieser Phase? (Ohne Angabe gelten sie als vollständig.) */
export function worldCovers(world: GameWorld, phase: RegionPhase): boolean {
  return !world.loadedPhase || phaseIndex(world.loadedPhase) >= phaseIndex(phase)
}
