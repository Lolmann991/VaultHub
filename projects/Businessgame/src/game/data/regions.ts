/** Spielphasen und Regionen (siehe konzept/02-spielfunktionen.md, Abschnitt 2.2). */
import { COUNTRY_DATA } from './countries.generated'

export const REGION_PHASES = ['niedersachsen', 'deutschland', 'europa', 'welt'] as const
export type RegionPhase = (typeof REGION_PHASES)[number]

/** Startregion: Bundesland Niedersachsen. */
export const START_STATE_ID = 'DE-NI'
export const HOME_COUNTRY = 'DE'

/** Startposition der Kamera über Niedersachsen. */
export const START_VIEW = { lat: 52.7, lon: 9.4 } as const

export const REGION_SETTINGS = {
  /**
   * Anteil der Einwohner der aktuellen Region (alle spielbaren Städte), die Mobilfunk UND Heiminternet
   * erreichen müssen, damit die nächste Phase freigeschaltet wird.
   */
  unlockShare: 0.9,
  /** Kameraziel nach der Freischaltung einer Phase */
  views: {
    niedersachsen: { lat: 52.7, lon: 9.4, distance: 1.18 },
    deutschland: { lat: 51.2, lon: 10.4, distance: 1.3 },
    europa: { lat: 51, lon: 12, distance: 1.9 },
    welt: { lat: 30, lon: 10, distance: 2.8 },
  } as Record<RegionPhase, { lat: number; lon: number; distance: number }>,
} as const

export function phaseIndex(phase: RegionPhase): number {
  return REGION_PHASES.indexOf(phase)
}

/** Nächste Phase oder null in der letzten. */
export function nextPhase(phase: RegionPhase): RegionPhase | null {
  return REGION_PHASES[phaseIndex(phase) + 1] ?? null
}

/**
 * Ab welcher Phase ein Gebiet spielbar ist. `state` ist bei deutschen Städten der Bundesland-Code („DE-NI“),
 * sonst der ISO-Ländercode („FR“).
 */
export function phaseOfArea(state: string): RegionPhase {
  if (state === START_STATE_ID) return 'niedersachsen'
  const country = state.slice(0, 2)
  if (country === HOME_COUNTRY) return 'deutschland'
  return COUNTRY_DATA[country]?.zone === 'eu' ? 'europa' : 'welt'
}

/** Liegt die Stadt (bzw. das Gebiet) in einer Region, die in dieser Phase freigeschaltet ist? */
export function isCityUnlocked(city: { state: string }, phase: RegionPhase): boolean {
  return phaseIndex(phaseOfArea(city.state)) <= phaseIndex(phase)
}
