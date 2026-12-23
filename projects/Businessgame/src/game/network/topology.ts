import { dataCenterLevel, type MastGeneration } from '../data/network'
import type { GameWorld } from '../world'
import { SATELLITE_SETTINGS, SATELLITES } from '../data/satellites'
import { cachedCoverCity, mastGrid } from './coverage'
import { betterGeneration, managedCoverage } from './managed'
import { hasGroundStation, satelliteShares, satelliteSurface, satellitesInOrbit } from './satellites'
import { mastCapacity } from './tech'
import { entitiesOf, type EntityRef, type NetworkDerived, type NetworkState } from './types'

const done = (b: { buildDaysLeft: number }) => b.buildDaysLeft <= 0
const SATELLITE_PEOPLE_PER_CUSTOMER = SATELLITE_SETTINGS.peoplePerCustomer

export function refKey(ref: EntityRef): string {
  return `${ref.kind}:${ref.id}`
}

export interface Topology {
  /** Knoten-ID → Rechenzentrum-ID (nur fertige Kabel und Gebäude) */
  nodeUplink: Map<number, number>
  onlineMasts: Set<number>
  onlineHomes: Set<number>
  /** Rechenzentren, über die mindestens ein Mast oder Ortsnetz online ist */
  activeDataCenters: Set<number>
}

/**
 * Wer ist mit wem verbunden? Ein Mast ist online bei Mast → Knoten → Rechenzentrum,
 * ein Ortsnetz bei Ortsnetz → Rechenzentrum oder Ortsnetz → Knoten → Rechenzentrum (alles fertig gebaut).
 */
export function computeTopology(net: NetworkState): Topology {
  const masts = new Set(net.masts.filter(done).map((m) => m.id))
  const homes = new Set(net.homes.filter(done).map((h) => h.id))
  const nodes = new Set(net.nodes.filter(done).map((n) => n.id))
  const dcs = new Set(net.dataCenters.filter(done).map((d) => d.id))
  const nodeUplink = new Map<number, number>()
  const leafUplinks: { kind: 'mast' | 'home'; id: number; to: EntityRef }[] = []

  for (const c of net.cables) {
    if (!done(c)) continue
    if (c.from.kind === 'node' && c.to.kind === 'dataCenter') {
      if (nodes.has(c.from.id) && dcs.has(c.to.id)) nodeUplink.set(c.from.id, c.to.id)
    } else if (c.from.kind === 'mast' && masts.has(c.from.id)) {
      leafUplinks.push({ kind: 'mast', id: c.from.id, to: c.to })
    } else if (c.from.kind === 'home' && homes.has(c.from.id)) {
      leafUplinks.push({ kind: 'home', id: c.from.id, to: c.to })
    }
  }

  const onlineMasts = new Set<number>()
  const onlineHomes = new Set<number>()
  const activeDataCenters = new Set<number>()
  for (const leaf of leafUplinks) {
    const dc =
      leaf.to.kind === 'dataCenter'
        ? dcs.has(leaf.to.id)
          ? leaf.to.id
          : undefined
        : leaf.to.kind === 'node' && nodes.has(leaf.to.id)
          ? nodeUplink.get(leaf.to.id)
          : undefined
    if (dc === undefined) continue
    ;(leaf.kind === 'mast' ? onlineMasts : onlineHomes).add(leaf.id)
    activeDataCenters.add(dc)
  }
  return { nodeUplink, onlineMasts, onlineHomes, activeDataCenters }
}

/** Berechnet Abdeckung und Kapazitäten neu. Aufrufen nach jeder Änderung am Netz. */
export function recomputeNetwork(net: NetworkState, world: GameWorld): NetworkState {
  const topo = computeTopology(net)
  const online = net.masts.filter((m) => topo.onlineMasts.has(m.id))

  const cityCoverage: Record<number, number> = {}
  const cityCapacity: Record<number, number> = {}
  const cityGeneration: Record<number, MastGeneration> = {}
  const generationOf = new Map(online.map((m) => [m.id, m.generation]))
  const GEN_ORDER: MastGeneration[] = ['2G', '3G', '4G', '5G']
  let reachablePopulation = 0

  // Zuerst: welcher Mast deckt wie viele Einwohner in welcher Stadt ab?
  const mastShares = new Map<number, { cityId: number; people: number }[]>()
  const grid = mastGrid(online)
  for (const city of world.cities) {
    const candidates = grid.near(city)
    if (candidates.length === 0) continue
    const cov = cachedCoverCity(city, candidates)
    if (cov.fraction <= 0) continue
    cityCoverage[city.id] = cov.fraction
    reachablePopulation += city.population * cov.fraction
    let best = 0
    for (const mastId of cov.perMast.keys())
      best = Math.max(best, GEN_ORDER.indexOf(generationOf.get(mastId) ?? '2G'))
    cityGeneration[city.id] = GEN_ORDER[best]!
    for (const [mastId, part] of cov.perMast) {
      const list = mastShares.get(mastId) ?? []
      list.push({ cityId: city.id, people: city.population * part })
      mastShares.set(mastId, list)
    }
  }
  // Dann: Kapazität jedes Masts anteilig nach abgedeckten Einwohnern auf die Städte verteilen
  for (const m of online) {
    const shares = mastShares.get(m.id)
    if (!shares) continue
    const total = shares.reduce((s, x) => s + x.people, 0)
    for (const { cityId, people } of shares) {
      cityCapacity[cityId] = (cityCapacity[cityId] ?? 0) + (mastCapacity(net, m.generation) * people) / total
    }
  }

  // Auslandsausbau: Fremdnetze ergänzen die eigenen Masten (Abdeckung = das Bessere, Kapazität addiert)
  const managed = managedCoverage(net.abroad, world)
  const population = net.abroad.length > 0 ? new Map(world.cities.map((c) => [c.id, c.population])) : null
  for (const [idText, cov] of Object.entries(managed.coverage)) {
    const id = Number(idText)
    const before = cityCoverage[id] ?? 0
    if (cov > before) {
      reachablePopulation += (cov - before) * (population?.get(id) ?? 0)
      cityCoverage[id] = cov
    }
    cityCapacity[id] = (cityCapacity[id] ?? 0) + managed.capacity[id]!
    cityGeneration[id] = betterGeneration(cityGeneration[id], managed.generation[id]!)
  }

  // Satelliten: versorgen, was die Masten nicht erreichen (Bodenstation = irgendein fertiges Rechenzentrum)
  const orbit = satellitesInOrbit(net)
  const ground = hasGroundStation(net)
  const onlineSatellites = ground ? orbit : []
  if (onlineSatellites.length > 0) {
    const satById = new Map(onlineSatellites.map((s) => [s.id, s]))
    const pop = new Map(world.cities.map((c) => [c.id, c.population]))
    for (const share of satelliteShares(onlineSatellites, world.cities, cityCoverage)) {
      const spec = SATELLITES[satById.get(share.satelliteId)!.model]
      const population = pop.get(share.cityId) ?? 1
      cityCoverage[share.cityId] = Math.min(1, (cityCoverage[share.cityId] ?? 0) + share.people / population)
      cityCapacity[share.cityId] =
        (cityCapacity[share.cityId] ?? 0) + share.people / SATELLITE_PEOPLE_PER_CUSTOMER
      const g = cityGeneration[share.cityId]
      if (!g || GEN_ORDER.indexOf(spec.generation) > GEN_ORDER.indexOf(g))
        cityGeneration[share.cityId] = spec.generation
      reachablePopulation += share.people
    }
    // Ohne Masten oder Ortsnetze am Rechenzentrum zählt das erste fertige als Bodenstation
    if (topo.activeDataCenters.size === 0) {
      const first = net.dataCenters.find((d) => d.buildDaysLeft <= 0)
      if (first) topo.activeDataCenters.add(first.id)
    }
  }

  const derived: NetworkDerived = {
    onlineMasts: [...topo.onlineMasts].sort((a, b) => a - b),
    cityCoverage,
    cityCapacity,
    cityGeneration,
    reachablePopulation: Math.round(reachablePopulation),
    dataCenterCapacity: Math.round(
      net.dataCenters
        .filter((d) => topo.activeDataCenters.has(d.id))
        .reduce((sum, d) => sum + dataCenterLevel(d.level).capacity, 0) + managed.dataCenterCapacity,
    ),
    onlineHomes: [...topo.onlineHomes].sort((a, b) => a - b),
    onlineSatellites: onlineSatellites.map((s) => s.id),
    satelliteSurface: satelliteSurface(orbit),
    managedHomes: managed.homes,
  }
  return { ...net, derived }
}

export type LinkStatus =
  | 'building'
  | 'online'
  | 'noCable'
  | 'cableBuilding'
  | 'nodeBuilding'
  | 'nodeNoUplink'
  | 'dataCenterBuilding'
  | 'noGroundStation'

/**
 * Warum ist ein Mast/Knoten/Ortsnetz (nicht) online? Folgt der Kette nach oben bis zum Rechenzentrum
 * und meldet das erste fehlende Glied.
 */
export function linkStatus(net: NetworkState, ref: EntityRef): LinkStatus {
  const sameRef = (a: EntityRef, b: EntityRef) => a.kind === b.kind && a.id === b.id
  const building = (r: EntityRef) =>
    (entitiesOf(net, r.kind).find((e) => e.id === r.id)?.buildDaysLeft ?? 0) > 0
  if (building(ref)) return 'building'
  if (ref.kind === 'dataCenter') return 'online'
  if (ref.kind === 'satellite') return hasGroundStation(net) ? 'online' : 'noGroundStation'

  const uplink = net.cables.find((c) => sameRef(c.from, ref))
  if (!uplink) return ref.kind === 'node' ? 'nodeNoUplink' : 'noCable'
  if (uplink.buildDaysLeft > 0) return 'cableBuilding'
  if (uplink.to.kind === 'dataCenter') return building(uplink.to) ? 'dataCenterBuilding' : 'online'

  if (building(uplink.to)) return 'nodeBuilding'
  const nodeStatus = linkStatus(net, uplink.to)
  return nodeStatus === 'online' ? 'online' : nodeStatus === 'building' ? 'nodeBuilding' : nodeStatus
}
