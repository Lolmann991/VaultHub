/**
 * Fremdnetze aus dem Auslandsausbau: Welche Städte eines Landes sind beim aktuellen Fortschritt versorgt?
 * Reine Funktionen, von `recomputeNetwork()` genutzt. Die Auftragslogik steht in `src/game/abroad.ts`.
 */
import { ABROAD } from '../data/automation'
import { MAST_GENERATIONS, type MastGeneration } from '../data/network'
import { householdsOf, type City } from '../geo'
import { countryOf } from '../market'
import type { GameWorld } from '../world'
import type { AbroadCountry, ManagedHome } from './types'

const index = new WeakMap<readonly City[], Map<string, City[]>>()

/** Städte je Land (ISO-Code), größte zuerst. Zwischengespeichert je Städteliste. */
export function citiesByCountry(world: GameWorld): Map<string, City[]> {
  let map = index.get(world.cities)
  if (!map) {
    map = new Map()
    for (const c of world.cities) {
      const iso = countryOf(c)
      const list = map.get(iso)
      if (list) list.push(c)
      else map.set(iso, [c])
    }
    for (const list of map.values()) list.sort((a, b) => b.population - a.population || a.id - b.id)
    index.set(world.cities, map)
  }
  return map
}

export function countryCities(world: GameWorld, iso: string): readonly City[] {
  return citiesByCountry(world).get(iso) ?? []
}

export interface ManagedCity {
  city: City
  /** Ausgebauter Anteil der Stadt (0–1) */
  share: number
}

/**
 * Versorgte Städte bei einem Fortschritt: Der Fortschritt ist der Anteil der Einwohner des Landes,
 * die Städte kommen der Größe nach dran (die Grenzstadt anteilig).
 */
export function managedCities(cities: readonly City[], progress: number): ManagedCity[] {
  if (progress <= 0) return []
  const total = cities.reduce((s, c) => s + c.population, 0)
  const target = Math.min(1, progress) * total
  const result: ManagedCity[] = []
  let acc = 0
  for (const city of cities) {
    if (acc >= target) break
    const share = progress >= 1 ? 1 : Math.min(1, (target - acc) / Math.max(1, city.population))
    result.push({ city, share })
    acc += city.population
  }
  return result
}

export interface ManagedCoverage {
  coverage: Record<number, number>
  capacity: Record<number, number>
  generation: Record<number, MastGeneration>
  homes: Record<number, ManagedHome>
  /** Kundenkapazität der eigenen Rechenzentren der Fremdnetze */
  dataCenterCapacity: number
}

/** Abdeckung aller Länder im Auslandsausbau (vor der Verrechnung mit eigenen Masten). */
export function managedCoverage(abroad: readonly AbroadCountry[], world: GameWorld): ManagedCoverage {
  const out: ManagedCoverage = {
    coverage: {},
    capacity: {},
    generation: {},
    homes: {},
    dataCenterCapacity: 0,
  }
  for (const country of abroad) {
    for (const { city, share } of managedCities(countryCities(world, country.iso), country.progress)) {
      const cov = share * ABROAD.mobileCoverage
      const households = householdsOf(city)
      const degree = share * ABROAD.homeDegree
      const mobileCap = city.population * cov * ABROAD.mobileCapacityPerPerson
      out.coverage[city.id] = cov
      out.capacity[city.id] = mobileCap
      out.generation[city.id] = country.generation
      out.homes[city.id] = { technology: country.homeTech, degree, households }
      out.dataCenterCapacity += mobileCap + households * degree * ABROAD.homeCapacityPerHousehold
    }
  }
  return out
}

/** Höhere der beiden Generationen */
export function betterGeneration(a: MastGeneration | undefined, b: MastGeneration): MastGeneration {
  if (!a) return b
  return MAST_GENERATIONS.indexOf(b) > MAST_GENERATIONS.indexOf(a) ? b : a
}
