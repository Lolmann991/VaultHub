import { SATELLITE_SETTINGS, SATELLITES, type SatelliteModel } from '../data/satellites'
import { spend } from '../finance'
import { distanceKm, EARTH_RADIUS_KM, type City } from '../geo'
import type { GameState } from '../state'
import type { BuildError, BuildResult } from './build'
import { scaledCost, scaledDays } from './tech'
import type { NetworkState, Satellite } from './types'

export interface SatelliteQuote {
  cost: number
  buildDays: number
}

/** Kosten und Dauer bis zum Start eines Satelliten (mit Partner-Rabatt). */
export function quoteSatellite(
  net: NetworkState,
  model: SatelliteModel,
): { ok: true; quote: SatelliteQuote } | { ok: false; reason: BuildError } {
  if (!net.tech.satelliteModels.includes(model)) return { ok: false, reason: 'needsResearch' }
  const spec = SATELLITES[model]
  return {
    ok: true,
    quote: {
      cost: scaledCost(spec.cost, net.tech, 'satellite'),
      buildDays: scaledDays(spec.buildDays, net.tech, 'satellite'),
    },
  }
}

/**
 * Baut einen Satelliten und startet ihn nach der Bauzeit mit einer Rakete. Die Position ist der Mittelpunkt
 * der Ausleuchtzone (auch über dem Meer möglich).
 */
export function buildSatellite(
  state: GameState,
  at: { lat: number; lon: number },
  model: SatelliteModel,
): BuildResult {
  const q = quoteSatellite(state.network, model)
  if (!q.ok) return q
  const paid = spend(state, 'construction', q.quote.cost)
  if (!paid) return { ok: false, reason: 'noMoney' }
  const net = paid.network
  const id = net.nextId
  const sat: Satellite = { id, lat: at.lat, lon: at.lon, model, buildDaysLeft: q.quote.buildDays }
  return {
    ok: true,
    id,
    cost: q.quote.cost,
    state: { ...paid, network: { ...net, nextId: id + 1, satellites: [...net.satellites, sat] } },
  }
}

/** Satelliten im Orbit. Online sind sie, sobald irgendwo ein fertiges Rechenzentrum als Bodenstation steht. */
export function satellitesInOrbit(net: NetworkState): Satellite[] {
  return net.satellites.filter((s) => s.buildDaysLeft <= 0)
}

export function hasGroundStation(net: NetworkState): boolean {
  return net.dataCenters.some((d) => d.buildDaysLeft <= 0)
}

export interface SatelliteShare {
  satelliteId: number
  cityId: number
  /** Versorgte Einwohner */
  people: number
}

/**
 * Verteilt die Kapazität der Satelliten auf die Städte in ihrer Ausleuchtzone. Masten haben Vorrang:
 * Ein Satellit versorgt nur Einwohner, die noch kein Mast erreicht. Pro Kundenplatz versorgt er
 * `peoplePerCustomer` Einwohner; reicht die Kapazität nicht, bekommt jede Stadt anteilig weniger.
 * `covered` = bereits versorgter Anteil je Stadt (wird nicht verändert).
 */
export function satelliteShares(
  satellites: readonly Satellite[],
  cities: readonly City[],
  covered: Readonly<Record<number, number>>,
): SatelliteShare[] {
  const shares: SatelliteShare[] = []
  const extra = new Map<number, number>()
  for (const sat of satellites) {
    const spec = SATELLITES[sat.model]
    const dLat = (spec.radiusKm / EARTH_RADIUS_KM) * (180 / Math.PI)
    const inZone: { city: City; open: number }[] = []
    let open = 0
    for (const city of cities) {
      if (Math.abs(city.lat - sat.lat) > dLat) continue
      if (distanceKm(city, sat) > spec.radiusKm) continue
      const done = Math.min(1, (covered[city.id] ?? 0) + (extra.get(city.id) ?? 0))
      const people = city.population * (1 - done)
      if (people <= 0) continue
      inZone.push({ city, open: people })
      open += people
    }
    if (open <= 0) continue
    const scale = Math.min(1, (spec.capacity * SATELLITE_SETTINGS.peoplePerCustomer) / open)
    for (const { city, open: people } of inZone) {
      const served = people * scale
      shares.push({ satelliteId: sat.id, cityId: city.id, people: served })
      extra.set(city.id, (extra.get(city.id) ?? 0) + served / city.population)
    }
  }
  return shares
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))
/** Gleichmäßig verteilte Punkte auf der Kugel (Fibonacci-Gitter), als lat/lon */
const SURFACE_POINTS: { lat: number; lon: number }[] = Array.from(
  { length: SATELLITE_SETTINGS.surfaceSamples },
  (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / SATELLITE_SETTINGS.surfaceSamples
    const lon = ((i * GOLDEN_ANGLE * 180) / Math.PI) % 360
    return { lat: (Math.asin(y) * 180) / Math.PI, lon: lon > 180 ? lon - 360 : lon }
  },
)

/** Anteil der Erdoberfläche (inkl. Meere), die mindestens ein Satellit ausleuchtet. */
export function satelliteSurface(satellites: readonly Satellite[]): number {
  if (satellites.length === 0) return 0
  let hit = 0
  for (const p of SURFACE_POINTS) {
    if (satellites.some((s) => distanceKm(p, s) <= SATELLITES[s.model].radiusKm)) hit++
  }
  return hit / SURFACE_POINTS.length
}
