/**
 * Spielende: Die ganze Welt ist versorgt (konzept/02-spielfunktionen.md, Abschnitt 10). Danach geht das Spiel
 * als Endlosspiel weiter. Reine Funktionen.
 */
import { VICTORY } from './data/victory'
import { totalHomeCustomers } from './home/demand'
import { addMessage } from './messages'
import { totalMobileCustomers } from './mobile/demand'
import { regionSupply, worldCovers } from './regions'
import type { GameState } from './state'
import type { GameWorld } from './world'

export interface GameStats {
  /** Gespielte Spieltage */
  days: number
  /** Tarifeinnahmen insgesamt (Mobilfunk + Heiminternet) */
  revenue: number
  mobileCustomers: number
  homeCustomers: number
  masts: number
  dataCenters: number
  cableKm: number
  satellites: number
  /** Fertig ausgebaute Länder im Auslandsausbau */
  countries: number
}

export interface VictoryState {
  day: number
  stats: GameStats
}

export function gameStats(state: GameState): GameStats {
  const net = state.network
  const tariffIncome = (l: GameState['ledger']) =>
    Math.max(0, l.mobileTariffs ?? 0) + Math.max(0, l.homeTariffs ?? 0)
  return {
    days: state.day,
    revenue: Math.round(
      state.reports.reduce((s, r) => s + tariffIncome(r.ledger), 0) + tariffIncome(state.ledger),
    ),
    mobileCustomers: Math.round(totalMobileCustomers(state.mobile)),
    homeCustomers: Math.round(totalHomeCustomers(state.home)),
    masts: net.masts.length,
    dataCenters: net.dataCenters.length,
    cableKm: Math.round(net.cables.reduce((s, c) => s + c.lengthKm, 0)),
    satellites: net.satellites.filter((s) => s.buildDaysLeft <= 0).length,
    countries: net.abroad.filter((c) => c.doneDay !== null).length,
  }
}

export interface VictoryProgress {
  /** Versorgter Anteil der Weltbevölkerung */
  supply: number
  /** Ausgeleuchteter Anteil der Erdoberfläche */
  surface: number
  done: boolean
}

/** Stand auf dem Weg zum Sieg (sinnvoll erst in der Phase Welt). */
export function victoryProgress(state: GameState, world: GameWorld): VictoryProgress {
  const surface = state.network.derived.satelliteSurface
  const supply = regionSupply(state, world, 'welt').share
  return { supply, surface, done: supply >= VICTORY.supplyShare && surface >= VICTORY.surfaceShare }
}

/**
 * Täglich in der Phase Welt: Sind Bevölkerung und Fläche versorgt, ist das Spiel gewonnen (einmalig).
 * Die teure Versorgungsrechnung läuft erst, wenn die Satelliten die Fläche schon abdecken.
 */
export function advanceVictory(state: GameState, world: GameWorld): GameState {
  if (state.victory || state.regions.phase !== 'welt' || !worldCovers(world, 'welt')) return state
  if (state.network.derived.satelliteSurface < VICTORY.surfaceShare) return state
  if (!victoryProgress(state, world).done) return state
  const next: GameState = { ...state, victory: { day: state.day, stats: gameStats(state) } }
  return addMessage(next, 'success', 'victory')
}
