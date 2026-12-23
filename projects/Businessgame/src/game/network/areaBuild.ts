/**
 * Flächenbau: alle Städte in einem Kreis auf einmal ausbauen.
 * - Je Stadt ohne eigenen Mast ein Mast in der Stadtmitte.
 * - Masten und Ortsnetze werden zu Knoten mit je bis zu 6 Anschlüssen gebündelt (vorhandene Knoten mit freien
 *   Plätzen in der Nähe zuerst).
 * - Jeder Knoten hängt am Rechenzentrum mit der niedrigsten geschätzten Auslastung in Reichweite. Ist keins frei,
 *   kommt ein neues Rechenzentrum dazu.
 * - Heiminternet nach Voreinstellung (Technik und Ausbaugrad).
 * - Auf Wunsch (`upgrade`) werden vorhandene Masten im Kreis auf die gewählte Generation und vorhandene Ortsnetze
 *   auf die gewählte Technik bzw. den Ausbaugrad aufgerüstet. Abgestuft wird nie.
 */
import { AREA_BUILD } from '../data/areaBuild'
import { HOME_TECH_ORDER, type HomeTech } from '../data/home'
import {
  CABLE,
  DATA_CENTER,
  MASTS,
  MAST_GENERATIONS,
  NODE,
  dataCenterLevel,
  type MastGeneration,
} from '../data/network'
import { isCityUnlocked } from '../data/regions'
import { distanceKm, householdsOf, type City } from '../geo'
import type { GameState } from '../state'
import type { GameWorld } from '../world'
import {
  buildCable,
  buildDataCenter,
  buildMast,
  buildNode,
  findEntity,
  quoteMastUpgrade,
  upgradeMast,
  type BuildError,
} from './build'
import { cityRadiusKm } from './coverage'
import { buildHome, homeAreaOfCity, quoteHome } from './homeBuild'
import { mastCapacity, scaledCost } from './tech'
import { recomputeNetwork } from './topology'
import type { EntityRef, NetworkState } from './types'

export interface AreaSettings {
  radiusKm: number
  /** Mast-Generation für neue Masten; null = keine Masten */
  generation: MastGeneration | null
  /** Heiminternet-Voreinstellung; null = kein Heiminternet */
  home: { technology: HomeTech; degree: number } | null
  /** Vorhandene Masten und Ortsnetze im Kreis aufrüsten (z. B. 2G → 5G, DSL → Glasfaser) */
  upgrade: boolean
}

interface Point {
  lat: number
  lon: number
}

/** Ein Anschluss an einen Knoten: neuer oder vorhandener Mast bzw. Ortsnetz */
interface Leaf extends Point {
  kind: 'mast' | 'home'
  /** Vorhandenes Bauwerk (sonst neu, über `cityId`) */
  id?: number
  cityId: number
  load: number
}

/** Knoten: vorhandener (id) oder neuer, mit den Anschlüssen (Indizes in `leaves`) */
export interface PlannedNode extends Point {
  id?: number
  leaves: number[]
  /** Rechenzentrum: vorhandenes (`dataCenterId`) oder neues (`newDataCenter`, Index in `dataCenters`) */
  dataCenterId?: number
  newDataCenter?: number
  /** Knoten hat schon ein Kabel zum Rechenzentrum */
  hasUplink: boolean
  load: number
}

export interface PlannedDataCenter extends Point {
  id?: number
  /** Geschätzte Last nach dem Ausbau (Kunden) */
  load: number
  /** Kapazität bei der höchsten erforschten Stufe */
  capacity: number
}

export interface AreaPlan {
  center: Point
  settings: AreaSettings
  /** Alle bebaubaren Städte im Kreis */
  cityCount: number
  masts: { cityId: number; lat: number; lon: number }[]
  /** Vorhandene Masten, die auf `settings.generation` aufgerüstet werden */
  mastUpgrades: { id: number; from: MastGeneration; cost: number }[]
  /** Ortsnetze: neu oder Upgrade, mit der Technik und dem Ausbaugrad, die gebaut werden */
  homes: { cityId: number; upgrade: boolean; technology: HomeTech; degree: number; cost: number }[]
  leaves: Leaf[]
  nodes: PlannedNode[]
  /** Rechenzentren, die Knoten aus diesem Plan bekommen (vorhandene und neue) */
  dataCenters: PlannedDataCenter[]
  cables: number
  cost: {
    masts: number
    mastUpgrades: number
    nodes: number
    dataCenters: number
    cables: number
    homes: number
    total: number
  }
  /** Mehr Städte im Kreis als `AREA_BUILD.maxCities`: nur die größten sind geplant */
  truncated: boolean
}

/** Städte im Kreis, die man selbst bebauen darf (freigeschaltet, nicht vom Auslandsausbau versorgt). */
export function citiesInArea(state: GameState, world: GameWorld, center: Point, radiusKm: number): City[] {
  const contracted = new Set(state.network.abroad.map((a) => a.iso))
  const dLat = radiusKm / 111.32
  return world.cities
    .filter(
      (c) =>
        Math.abs(c.lat - center.lat) <= dLat &&
        distanceKm(c, center) <= radiusKm &&
        isCityUnlocked(c, state.regions.phase) &&
        !contracted.has(c.state.slice(0, 2)) &&
        !state.network.derived.managedHomes[c.id],
    )
    .sort((a, b) => b.population - a.population)
}

/** Plant den Ausbau eines Kreises (baut nichts). */
export function planArea(
  state: GameState,
  world: GameWorld,
  center: Point,
  settings: AreaSettings,
): AreaPlan {
  const net = state.network
  const all = citiesInArea(state, world, center, settings.radiusKm)
  const cities = all.slice(0, AREA_BUILD.maxCities)
  const leaves: Leaf[] = []
  const masts: AreaPlan['masts'] = []
  const homes: AreaPlan['homes'] = []
  const linked = uplinkedLeaves(net)
  const mastUpgrades = settings.generation && settings.upgrade ? planMastUpgrades(net, center, settings) : []
  const upgradedTo = new Map(mastUpgrades.map((u) => [u.id, settings.generation!]))

  for (const city of cities) {
    if (settings.generation) {
      const reach = Math.max(cityRadiusKm(city.population), MASTS[settings.generation].radiusKm * 0.5)
      const near = net.masts.find((m) => distanceKm(m, city) <= reach)
      if (!near) {
        masts.push({ cityId: city.id, lat: city.lat, lon: city.lon })
        leaves.push({
          kind: 'mast',
          cityId: city.id,
          lat: city.lat,
          lon: city.lon,
          load: mastLoad(net, settings.generation),
        })
      } else if (
        !linked.has(`mast:${near.id}`) &&
        !leaves.some((l) => l.kind === 'mast' && l.id === near.id)
      ) {
        // Vorhandener Mast ohne Anschluss: mit verbinden
        leaves.push({
          kind: 'mast',
          id: near.id,
          cityId: city.id,
          lat: near.lat,
          lon: near.lon,
          load: mastLoad(net, upgradedTo.get(near.id) ?? near.generation),
        })
      }
    }
    if (settings.home) {
      const existing = homeAreaOfCity(net, city.id)
      // Nie abstufen: bei einem Upgrade bleibt die bessere Technik bzw. der höhere Ausbaugrad
      const technology =
        existing &&
        HOME_TECH_ORDER.indexOf(existing.technology) > HOME_TECH_ORDER.indexOf(settings.home.technology)
          ? existing.technology
          : settings.home.technology
      const degree = Math.max(settings.home.degree, existing?.degree ?? 0)
      const q = !existing || settings.upgrade ? quoteHome(net, world, city.id, technology, degree) : null
      if (q?.ok) homes.push({ cityId: city.id, upgrade: q.upgrade, technology, degree, cost: q.quote.cost })
      const load = householdsOf(city) * degree * AREA_BUILD.homeLoadShare
      if (!existing && q?.ok)
        leaves.push({ kind: 'home', cityId: city.id, lat: city.lat, lon: city.lon, load })
      else if (existing && !linked.has(`home:${existing.id}`))
        leaves.push({
          kind: 'home',
          id: existing.id,
          cityId: city.id,
          lat: existing.lat,
          lon: existing.lon,
          load,
        })
    }
  }

  const nodes = clusterLeaves(net, leaves)
  const dataCenters = assignDataCenters(net, nodes)

  const mastCost = settings.generation ? scaledCost(MASTS[settings.generation].cost, net.tech, 'mast') : 0
  const newNodes = nodes.filter((n) => n.id === undefined).length
  const newDcs = dataCenters.filter((d) => d.id === undefined).length
  let cableCost = 0
  let cables = 0
  const cableTo = (a: Point, b: Point) => {
    cables++
    cableCost += scaledCost(Math.max(CABLE.minKm, distanceKm(a, b)) * CABLE.costPerKm, net.tech, 'cable')
  }
  for (const node of nodes) {
    for (const i of node.leaves) cableTo(leaves[i]!, node)
    if (!node.hasUplink)
      cableTo(node, dataCenters[node.newDataCenter ?? -1] ?? findDc(net, node.dataCenterId)!)
  }
  const cost = {
    masts: masts.length * mastCost,
    mastUpgrades: mastUpgrades.reduce((s, u) => s + u.cost, 0),
    nodes: newNodes * scaledCost(NODE.cost, net.tech, 'node'),
    dataCenters: newDcs * scaledCost(DATA_CENTER.cost, net.tech, 'dataCenter'),
    cables: cableCost,
    homes: homes.reduce((s, h) => s + h.cost, 0),
    total: 0,
  }
  cost.total = cost.masts + cost.mastUpgrades + cost.nodes + cost.dataCenters + cost.cables + cost.homes
  return {
    center,
    settings,
    cityCount: all.length,
    masts,
    mastUpgrades,
    homes,
    leaves,
    nodes,
    dataCenters,
    cables,
    cost,
    truncated: all.length > cities.length,
  }
}

export type AreaBuildResult =
  | {
      ok: true
      state: GameState
      /** Neue Mast-IDs und ausgebaute Städte (für die Förderung) */
      mastIds: number[]
      homes: { cityId: number; cost: number }[]
      plan: AreaPlan
    }
  | { ok: false; reason: BuildError | 'nothingToBuild' }

/** Baut einen Plan (`planArea()` mit denselben Werten, frisch gerechnet). Nur wenn das Geld für alles reicht. */
export function buildArea(
  state: GameState,
  world: GameWorld,
  center: Point,
  settings: AreaSettings,
): AreaBuildResult {
  const plan = planArea(state, world, center, settings)
  if (plan.masts.length + plan.mastUpgrades.length + plan.homes.length + plan.leaves.length === 0)
    return { ok: false, reason: 'nothingToBuild' }
  if (plan.cost.total > state.money) return { ok: false, reason: 'noMoney' }

  let s = state
  const fail = (reason: BuildError): AreaBuildResult => ({ ok: false, reason })
  // 1. Neue Rechenzentren
  const dcIds: number[] = []
  for (const dc of plan.dataCenters) {
    if (dc.id !== undefined) {
      dcIds.push(dc.id)
      continue
    }
    const r = buildDataCenter(s, dc)
    if (!r.ok) return fail(r.reason)
    s = r.state
    dcIds.push(r.id)
  }
  // 2. Masten und Ortsnetze
  const mastIds: number[] = []
  const newMast = new Map<number, number>()
  for (const m of plan.masts) {
    const r = buildMast(s, m, settings.generation!)
    if (!r.ok) return fail(r.reason)
    s = r.state
    mastIds.push(r.id)
    newMast.set(m.cityId, r.id)
  }
  for (const u of plan.mastUpgrades) {
    const r = upgradeMast(s, u.id, settings.generation!)
    if (!r.ok) return fail(r.reason)
    s = r.state
  }
  const homes: { cityId: number; cost: number }[] = []
  const newHome = new Map<number, number>()
  for (const h of plan.homes) {
    const r = buildHome(s, world, h.cityId, h.technology, h.degree)
    if (!r.ok) return fail(r.reason)
    s = r.state
    homes.push({ cityId: h.cityId, cost: r.cost ?? 0 })
    if (!h.upgrade) newHome.set(h.cityId, r.id)
  }
  // 3. Knoten und Kabel
  for (const node of plan.nodes) {
    let nodeId = node.id
    if (nodeId === undefined) {
      const r = buildNode(s, node)
      if (!r.ok) return fail(r.reason)
      s = r.state
      nodeId = r.id
    }
    const nodeRef: EntityRef = { kind: 'node', id: nodeId }
    for (const i of node.leaves) {
      const leaf = plan.leaves[i]!
      const id = leaf.id ?? (leaf.kind === 'mast' ? newMast.get(leaf.cityId) : newHome.get(leaf.cityId))
      if (id === undefined) continue
      const r = buildCable(s, { kind: leaf.kind, id }, nodeRef)
      if (!r.ok) return fail(r.reason)
      s = r.state
    }
    if (!node.hasUplink) {
      const dcId = node.newDataCenter !== undefined ? dcIds[node.newDataCenter]! : node.dataCenterId!
      const r = buildCable(s, nodeRef, { kind: 'dataCenter', id: dcId })
      if (!r.ok) return fail(r.reason)
      s = r.state
    }
  }
  return { ok: true, state: { ...s, network: recomputeNetwork(s.network, world) }, mastIds, homes, plan }
}

/** Höchste Heiminternet-Technik, die erforscht ist (für die Vorauswahl). */
export function bestHomeTech(net: NetworkState): HomeTech {
  return [...HOME_TECH_ORDER].reverse().find((t) => net.tech.homeTechs.includes(t)) ?? 'dsl'
}

// ---------------------------------------------------------------- intern

/** Eigene Masten im Kreis mit älterer Generation (fertig gebaut, ohne laufendes Upgrade). */
function planMastUpgrades(
  net: NetworkState,
  center: Point,
  settings: AreaSettings,
): AreaPlan['mastUpgrades'] {
  const target = settings.generation!
  const rank = MAST_GENERATIONS.indexOf(target)
  const out: AreaPlan['mastUpgrades'] = []
  for (const m of net.masts) {
    if (MAST_GENERATIONS.indexOf(m.generation) >= rank || distanceKm(m, center) > settings.radiusKm) continue
    const q = quoteMastUpgrade(net, m.id, target)
    if (q.ok) out.push({ id: m.id, from: m.generation, cost: q.cost })
  }
  return out
}

function mastLoad(net: NetworkState, generation: MastGeneration): number {
  return mastCapacity(net, generation)
}

/** Masten und Ortsnetze, die schon ein Kabel nach oben haben (Schlüssel `kind:id`). */
function uplinkedLeaves(net: NetworkState): Set<string> {
  const out = new Set<string>()
  for (const c of net.cables)
    if (c.from.kind === 'mast' || c.from.kind === 'home') out.add(`${c.from.kind}:${c.from.id}`)
  return out
}

function findDc(net: NetworkState, id: number | undefined): Point | undefined {
  return id === undefined ? undefined : findEntity(net, { kind: 'dataCenter', id })
}

/** Bündelt die Anschlüsse zu Knoten mit höchstens `NODE.maxLinks` Plätzen. */
function clusterLeaves(net: NetworkState, leaves: readonly Leaf[]): PlannedNode[] {
  const nodes: PlannedNode[] = []
  const free = new Set(leaves.map((_, i) => i))
  const used = new Map<number, number>()
  for (const c of net.cables) if (c.to.kind === 'node') used.set(c.to.id, (used.get(c.to.id) ?? 0) + 1)
  const uplinked = new Set(net.cables.filter((c) => c.from.kind === 'node').map((c) => c.from.id))

  // 1. Vorhandene Knoten mit freien Plätzen in der Nähe
  for (const n of net.nodes) {
    let slots = NODE.maxLinks - (used.get(n.id) ?? 0)
    if (slots <= 0) continue
    const near = [...free]
      .map((i) => ({ i, d: distanceKm(leaves[i]!, n) }))
      .filter((x) => x.d <= AREA_BUILD.reuseNodeKm)
      .sort((a, b) => a.d - b.d)
    const take: number[] = []
    for (const { i } of near) {
      if (slots-- <= 0) break
      take.push(i)
      free.delete(i)
    }
    if (take.length > 0)
      nodes.push({ id: n.id, lat: n.lat, lon: n.lon, leaves: take, hasUplink: uplinked.has(n.id), load: 0 })
  }

  // 2. Neue Knoten: vom Rand her je der äußerste Anschluss mit seinen nächsten Nachbarn
  while (free.size > 0) {
    const rest = [...free]
    const mid = centroid(rest.map((i) => leaves[i]!))
    const seed = rest.reduce((a, b) => (distanceKm(leaves[b]!, mid) > distanceKm(leaves[a]!, mid) ? b : a))
    const group = rest
      .map((i) => ({ i, d: distanceKm(leaves[i]!, leaves[seed]!) }))
      .sort((a, b) => a.d - b.d)
      .slice(0, NODE.maxLinks)
      .map((x) => x.i)
    for (const i of group) free.delete(i)
    // Knoten an den Anschluss, der der Mitte der Gruppe am nächsten liegt (liegt sicher in einer bebaubaren Stadt)
    const c = centroid(group.map((i) => leaves[i]!))
    const at = group.reduce((a, b) => (distanceKm(leaves[b]!, c) < distanceKm(leaves[a]!, c) ? b : a))
    nodes.push({ lat: leaves[at]!.lat, lon: leaves[at]!.lon, leaves: group, hasUplink: false, load: 0 })
  }
  for (const n of nodes) n.load = n.leaves.reduce((s, i) => s + leaves[i]!.load, 0)
  return nodes
}

/**
 * Verteilt die Knoten ohne Anschluss auf Rechenzentren: das mit der niedrigsten Auslastung danach (plus etwas
 * Entfernung), solange es nicht über die Kapazität der höchsten erforschten Stufe kommt. Sonst ein neues.
 */
function assignDataCenters(net: NetworkState, nodes: PlannedNode[]): PlannedDataCenter[] {
  const level = dataCenterLevel(net.tech.maxDataCenterLevel)
  const loads = existingDataCenterLoads(net)
  const pool: PlannedDataCenter[] = net.dataCenters.map((d) => ({
    id: d.id,
    lat: d.lat,
    lon: d.lon,
    load: loads.get(d.id) ?? 0,
    capacity: Math.max(level.capacity, dataCenterLevel(d.level).capacity),
  }))
  /** Knoten-Index → Index in `pool` */
  const poolOf = new Map<number, number>()
  const order = nodes
    .map((n, i) => ({ n, i }))
    .filter(({ n }) => !n.hasUplink)
    .sort((a, b) => b.n.load - a.n.load)
  for (const { n, i } of order) {
    let best = -1
    let bestScore = Infinity
    pool.forEach((dc, j) => {
      const d = distanceKm(dc, n)
      if (d > AREA_BUILD.maxDataCenterKm || dc.load + n.load > dc.capacity) return
      const score =
        (dc.load + n.load) / dc.capacity + (AREA_BUILD.distanceWeight * d) / AREA_BUILD.maxDataCenterKm
      if (score < bestScore) {
        bestScore = score
        best = j
      }
    })
    if (best < 0) {
      pool.push({ lat: n.lat, lon: n.lon, load: 0, capacity: level.capacity })
      best = pool.length - 1
    }
    pool[best]!.load += n.load
    poolOf.set(i, best)
  }
  // Ergebnis: nur betroffene Rechenzentren; neue bekommen einen Index in dieser Liste
  const used = [...new Set(poolOf.values())].sort((a, b) => a - b)
  const result = used.map((j) => pool[j]!)
  const index = new Map(used.map((j, k) => [j, k]))
  for (const [i, j] of poolOf) {
    const dc = pool[j]!
    if (dc.id !== undefined) nodes[i]!.dataCenterId = dc.id
    else nodes[i]!.newDataCenter = index.get(j)
  }
  return result
}

/** Geschätzte Last je vorhandenem Rechenzentrum aus den angeschlossenen Masten und Ortsnetzen (auch im Bau). */
function existingDataCenterLoads(net: NetworkState): Map<number, number> {
  const nodeDc = new Map<number, number>()
  for (const c of net.cables)
    if (c.from.kind === 'node' && c.to.kind === 'dataCenter') nodeDc.set(c.from.id, c.to.id)
  const loads = new Map<number, number>()
  const add = (dc: number | undefined, n: number) => {
    if (dc !== undefined) loads.set(dc, (loads.get(dc) ?? 0) + n)
  }
  for (const c of net.cables) {
    const dc = c.to.kind === 'dataCenter' ? c.to.id : c.to.kind === 'node' ? nodeDc.get(c.to.id) : undefined
    if (c.from.kind === 'mast') {
      const m = net.masts.find((x) => x.id === c.from.id)
      if (m) add(dc, mastCapacity(net, m.generation))
    } else if (c.from.kind === 'home') {
      const h = net.homes.find((x) => x.id === c.from.id)
      if (h) add(dc, h.households * h.degree * AREA_BUILD.homeLoadShare)
    }
  }
  return loads
}

function centroid(points: readonly Point[]): Point {
  let lat = 0
  let lon = 0
  for (const p of points) {
    lat += p.lat
    lon += p.lon
  }
  return { lat: lat / points.length, lon: lon / points.length }
}
