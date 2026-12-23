import type { RegionPhase } from './data/regions'
import type { City } from './geo'

/**
 * Statische Weltdaten (Städte usw.). Werden beim Start geladen und NICHT im Spielstand gespeichert.
 * Die Spiellogik bekommt sie als Parameter, damit sie rein und testbar bleibt.
 */
export interface GameWorld {
  cities: readonly City[]
  /**
   * Bis zu welcher Phase die Städte geladen sind (Europa und Welt werden erst bei Freischaltung nachgeladen).
   * Fehlt die Angabe (Tests), gelten die Städte als vollständig.
   */
  loadedPhase?: RegionPhase
}

export const EMPTY_WORLD: GameWorld = { cities: [], loadedPhase: 'niedersachsen' }

const grown = new WeakMap<readonly City[], { growth: Readonly<Record<number, number>>; world: GameWorld }>()

/**
 * Weltdaten mit den Bevölkerungsänderungen aus Ereignissen (Neubaugebiete, Landflucht).
 * Die Spiellogik bekommt immer die Grundwelt und wendet das hier selbst an; das Ergebnis wird je
 * Städteliste und Änderungsstand zwischengespeichert.
 */
export function worldWithGrowth(world: GameWorld, growth: Readonly<Record<number, number>>): GameWorld {
  if (Object.keys(growth).length === 0) return world
  const cached = grown.get(world.cities)
  if (cached && cached.growth === growth && cached.world.loadedPhase === world.loadedPhase)
    return cached.world
  const cities = world.cities.map((c) => {
    const f = growth[c.id]
    return f ? { ...c, population: Math.round(c.population * f) } : c
  })
  const result: GameWorld = { ...world, cities }
  grown.set(world.cities, { growth, world: result })
  return result
}
