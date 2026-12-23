import {
  CABLE,
  DATA_CENTER,
  MASTS,
  MAST_GENERATIONS as GENERATIONS,
  MAX_DATA_CENTER_LEVEL,
  NODE,
  dataCenterLevel,
  type MastGeneration,
} from '../data/network'
import { spend } from '../finance'
import { distanceKm } from '../geo'
import type { GameState } from '../state'
import type { GameWorld } from '../world'
import { scaledCost, scaledDays } from './tech'
import { recomputeNetwork } from './topology'
import { entitiesOf, type Cable, type EntityKind, type EntityRef, type NetworkState } from './types'

export type BuildError =
  | 'noMoney'
  | 'notFound'
  | 'invalidCable'
  | 'duplicateCable'
  | 'mastHasUplink'
  | 'nodeHasUplink'
  | 'homeHasUplink'
  | 'nodeFull'
  | 'maxLevel'
  | 'stillBuilding'
  | 'upgradeRunning'
  | 'alreadyBuilt'
  | 'notAnUpgrade'
  | 'needsResearch'
  | 'needsLicense'
  | 'needsDataCenter'

export type BuildResult =
  /** cost: bezahlte Baukosten (für Förderung) */
  { ok: true; state: GameState; id: number; cost?: number } | { ok: false; reason: BuildError }

interface Point {
  lat: number
  lon: number
}

function withNetwork(state: GameState, network: NetworkState): GameState {
  return { ...state, network }
}

function pay(state: GameState, cost: number): GameState | null {
  return spend(state, 'construction', cost)
}

export function buildMast(state: GameState, at: Point, generation: MastGeneration = '2G'): BuildResult {
  const spec = MASTS[generation]
  const tech = state.network.tech
  if (!tech.mastGenerations.includes(generation)) {
    return { ok: false, reason: tech.missingLicenses.includes(generation) ? 'needsLicense' : 'needsResearch' }
  }
  const paid = pay(state, scaledCost(spec.cost, tech, 'mast'))
  if (!paid) return { ok: false, reason: 'noMoney' }
  const id = paid.network.nextId
  const net = paid.network
  return {
    ok: true,
    id,
    state: withNetwork(paid, {
      ...net,
      nextId: id + 1,
      masts: [
        ...net.masts,
        {
          id,
          lat: at.lat,
          lon: at.lon,
          generation,
          buildDaysLeft: scaledDays(spec.buildDays, net.tech, 'mast'),
          upgrade: null,
        },
      ],
    }),
  }
}

export function buildNode(state: GameState, at: Point): BuildResult {
  const paid = pay(state, scaledCost(NODE.cost, state.network.tech, 'node'))
  if (!paid) return { ok: false, reason: 'noMoney' }
  const net = paid.network
  const id = net.nextId
  return {
    ok: true,
    id,
    state: withNetwork(paid, {
      ...net,
      nextId: id + 1,
      nodes: [
        ...net.nodes,
        { id, lat: at.lat, lon: at.lon, buildDaysLeft: scaledDays(NODE.buildDays, net.tech, 'node') },
      ],
    }),
  }
}

export function buildDataCenter(state: GameState, at: Point): BuildResult {
  const paid = pay(state, scaledCost(DATA_CENTER.cost, state.network.tech, 'dataCenter'))
  if (!paid) return { ok: false, reason: 'noMoney' }
  const net = paid.network
  const id = net.nextId
  return {
    ok: true,
    id,
    state: withNetwork(paid, {
      ...net,
      nextId: id + 1,
      dataCenters: [
        ...net.dataCenters,
        {
          id,
          lat: at.lat,
          lon: at.lon,
          buildDaysLeft: scaledDays(DATA_CENTER.buildDays, net.tech, 'dataCenter'),
          level: 1,
          upgradeDaysLeft: 0,
        },
      ],
    }),
  }
}

export function findEntity(net: NetworkState, ref: EntityRef): Point | undefined {
  return entitiesOf(net, ref.kind).find((e) => e.id === ref.id)
}

/** Kosten und Dauer des Ausbaus eines Rechenzentrums auf die nächste Stufe. */
export function quoteDataCenterUpgrade(
  net: NetworkState,
  id: number,
): { ok: true; level: number; cost: number; buildDays: number } | { ok: false; reason: BuildError } {
  const dc = net.dataCenters.find((d) => d.id === id)
  if (!dc) return { ok: false, reason: 'notFound' }
  if (dc.buildDaysLeft > 0) return { ok: false, reason: 'stillBuilding' }
  if (dc.upgradeDaysLeft > 0) return { ok: false, reason: 'upgradeRunning' }
  if (dc.level >= MAX_DATA_CENTER_LEVEL) return { ok: false, reason: 'maxLevel' }
  if (dc.level >= net.tech.maxDataCenterLevel) return { ok: false, reason: 'needsResearch' }
  const next = dataCenterLevel(dc.level + 1)
  return {
    ok: true,
    level: dc.level + 1,
    cost: scaledCost(next.cost, net.tech, 'dataCenter'),
    buildDays: scaledDays(next.buildDays, net.tech, 'dataCenter'),
  }
}

/** Anteil des Neupreises, den eine Mast-Aufrüstung kostet (Standort und Mast bleiben) */
export const MAST_UPGRADE_COST_SHARE = 0.7

/** Kosten und Dauer der Aufrüstung eines Masts auf eine höhere Generation. */
export function quoteMastUpgrade(
  net: NetworkState,
  id: number,
  generation: MastGeneration,
): { ok: true; cost: number; buildDays: number } | { ok: false; reason: BuildError } {
  const mast = net.masts.find((m) => m.id === id)
  if (!mast) return { ok: false, reason: 'notFound' }
  if (mast.buildDaysLeft > 0) return { ok: false, reason: 'stillBuilding' }
  if (mast.upgrade) return { ok: false, reason: 'upgradeRunning' }
  if (GENERATIONS.indexOf(generation) <= GENERATIONS.indexOf(mast.generation)) {
    return { ok: false, reason: 'notAnUpgrade' }
  }
  if (!net.tech.mastGenerations.includes(generation)) {
    return {
      ok: false,
      reason: net.tech.missingLicenses.includes(generation) ? 'needsLicense' : 'needsResearch',
    }
  }
  const spec = MASTS[generation]
  return {
    ok: true,
    cost: scaledCost(spec.cost * MAST_UPGRADE_COST_SHARE, net.tech, 'mast'),
    buildDays: scaledDays(spec.buildDays, net.tech, 'mast'),
  }
}

/** Rüstet einen Mast auf (z. B. 2G → 4G). Bis zum Abschluss sendet er mit der alten Generation. */
export function upgradeMast(state: GameState, id: number, generation: MastGeneration): BuildResult {
  const q = quoteMastUpgrade(state.network, id, generation)
  if (!q.ok) return q
  const paid = pay(state, q.cost)
  if (!paid) return { ok: false, reason: 'noMoney' }
  const net = paid.network
  return {
    ok: true,
    id,
    state: withNetwork(paid, {
      ...net,
      masts: net.masts.map((m) =>
        m.id === id ? { ...m, upgrade: { generation, daysLeft: q.buildDays } } : m,
      ),
    }),
  }
}

/** Baut ein Rechenzentrum eine Stufe aus. Während des Ausbaus arbeitet es mit der alten Stufe weiter. */
export function upgradeDataCenter(state: GameState, id: number): BuildResult {
  const q = quoteDataCenterUpgrade(state.network, id)
  if (!q.ok) return q
  const paid = pay(state, q.cost)
  if (!paid) return { ok: false, reason: 'noMoney' }
  const net = paid.network
  return {
    ok: true,
    id,
    state: withNetwork(paid, {
      ...net,
      dataCenters: net.dataCenters.map((d) => (d.id === id ? { ...d, upgradeDaysLeft: q.buildDays } : d)),
    }),
  }
}

export interface CableQuote {
  from: EntityRef
  to: EntityRef
  lengthKm: number
  cost: number
  buildDays: number
}

/** Prüft ein geplantes Kabel und berechnet Länge, Kosten und Bauzeit (ohne zu bauen). */
export function quoteCable(
  net: NetworkState,
  a: EntityRef,
  b: EntityRef,
): { ok: true; quote: CableQuote } | { ok: false; reason: BuildError } {
  // Richtung normalisieren: Mast/Ortsnetz → Knoten → Rechenzentrum (Ortsnetze auch direkt ans Rechenzentrum)
  const order: Record<EntityKind, number> = { satellite: -1, mast: 0, home: 0, node: 1, dataCenter: 2 }
  const [from, to] = order[a.kind] <= order[b.kind] ? [a, b] : [b, a]
  const validPair =
    (from.kind === 'mast' && to.kind === 'node') ||
    (from.kind === 'home' && (to.kind === 'node' || to.kind === 'dataCenter')) ||
    (from.kind === 'node' && to.kind === 'dataCenter')
  if (!validPair) return { ok: false, reason: 'invalidCable' }

  const pa = findEntity(net, from)
  const pb = findEntity(net, to)
  if (!pa || !pb) return { ok: false, reason: 'notFound' }

  const same = (x: EntityRef, y: EntityRef) => x.kind === y.kind && x.id === y.id
  if (net.cables.some((c) => same(c.from, from) && same(c.to, to)))
    return { ok: false, reason: 'duplicateCable' }
  // Jeder Mast, jedes Ortsnetz und jeder Knoten hat genau eine Verbindung „nach oben“
  if (net.cables.some((c) => same(c.from, from))) {
    const reason =
      from.kind === 'mast' ? 'mastHasUplink' : from.kind === 'home' ? 'homeHasUplink' : 'nodeHasUplink'
    return { ok: false, reason }
  }
  if (to.kind === 'node' && net.cables.filter((c) => same(c.to, to)).length >= NODE.maxLinks) {
    return { ok: false, reason: 'nodeFull' }
  }

  const lengthKm = Math.max(CABLE.minKm, distanceKm(pa, pb))
  return {
    ok: true,
    quote: {
      from,
      to,
      lengthKm,
      cost: scaledCost(lengthKm * CABLE.costPerKm, net.tech, 'cable'),
      buildDays: scaledDays(CABLE.baseDays + Math.ceil(lengthKm / CABLE.kmPerDay), net.tech, 'cable'),
    },
  }
}

export function buildCable(state: GameState, a: EntityRef, b: EntityRef): BuildResult {
  const q = quoteCable(state.network, a, b)
  if (!q.ok) return q
  const paid = pay(state, q.quote.cost)
  if (!paid) return { ok: false, reason: 'noMoney' }
  const net = paid.network
  const id = net.nextId
  const cable: Cable = {
    id,
    from: q.quote.from,
    to: q.quote.to,
    lengthKm: q.quote.lengthKm,
    buildDaysLeft: q.quote.buildDays,
  }
  return {
    ok: true,
    id,
    state: withNetwork(paid, { ...net, nextId: id + 1, cables: [...net.cables, cable] }),
  }
}

/** Reißt ein Gebäude ab (ohne Erstattung). Angeschlossene Kabel werden mit entfernt. */
export function demolish(state: GameState, ref: EntityRef, world: GameWorld): GameState {
  const net = state.network
  const keep = <T extends { id: number }>(list: T[], kind: EntityKind) =>
    ref.kind === kind ? list.filter((e) => e.id !== ref.id) : list
  const touches = (r: EntityRef) => r.kind === ref.kind && r.id === ref.id
  const next: NetworkState = {
    ...net,
    masts: keep(net.masts, 'mast'),
    nodes: keep(net.nodes, 'node'),
    dataCenters: keep(net.dataCenters, 'dataCenter'),
    homes: keep(net.homes, 'home'),
    satellites: keep(net.satellites, 'satellite'),
    cables: net.cables.filter((c) => !touches(c.from) && !touches(c.to)),
  }
  return withNetwork(state, recomputeNetwork(next, world))
}

export function demolishCable(state: GameState, cableId: number, world: GameWorld): GameState {
  const net = state.network
  return withNetwork(
    state,
    recomputeNetwork({ ...net, cables: net.cables.filter((c) => c.id !== cableId) }, world),
  )
}
