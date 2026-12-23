/** Geografische Grunddaten des Spiels. Reine Typen und Funktionen, ohne Rendering. */

export interface City {
  /** GeoNames-ID */
  id: number
  name: string
  /** ISO-3166-2-Code des Bundeslandes, z. B. "DE-NI" */
  state: string
  lat: number
  lon: number
  population: number
}

export interface RegionSummary {
  cityCount: number
  /** Summe der Einwohner aller spielbaren Städte */
  cityPopulation: number
  largestCity: City | null
}

/** Haushalte einer Stadt (Startwert: 2 Einwohner pro Haushalt). */
export function householdsOf(city: Pick<City, 'population'>, personsPerHousehold = 2): number {
  return Math.round(city.population / personsPerHousehold)
}

/** Kennzahlen aller Städte eines Bundeslandes. */
export function summarizeState(cities: readonly City[], stateId: string): RegionSummary {
  let cityCount = 0
  let cityPopulation = 0
  let largestCity: City | null = null
  for (const c of cities) {
    if (c.state !== stateId) continue
    cityCount++
    cityPopulation += c.population
    if (!largestCity || c.population > largestCity.population) largestCity = c
  }
  return { cityCount, cityPopulation, largestCity }
}

export const EARTH_RADIUS_KM = 6371

/** Großkreis-Entfernung zweier Punkte in Kilometern (Haversine). */
export function distanceKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const toRad = Math.PI / 180
  const dLat = (b.lat - a.lat) * toRad
  const dLon = (b.lon - a.lon) * toRad
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * toRad) * Math.cos(b.lat * toRad) * Math.sin(dLon / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)))
}
