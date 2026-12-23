import { HOME_TECH } from '../data/home'
import { CABLE, dataCenterLevel, MASTS, NODE } from '../data/network'
import { SATELLITES } from '../data/satellites'
import type { NetworkState } from './types'

/** Monatliche Wartungskosten aller fertigen Anlagen (positiver Betrag). */
export function maintenanceCost(net: NetworkState): number {
  const built = <T extends { buildDaysLeft: number }>(l: T[]) => l.filter((x) => x.buildDaysLeft <= 0)
  return Math.round(
    net.tech.maintenance *
      (built(net.masts).reduce((s, m) => s + MASTS[m.generation].maintenance, 0) +
        built(net.nodes).length * NODE.maintenance +
        built(net.dataCenters).reduce((s, d) => s + dataCenterLevel(d.level).maintenance, 0) +
        built(net.homes).reduce(
          (s, h) => s + HOME_TECH[h.technology].maintenancePerHousehold * h.households * h.degree,
          0,
        ) +
        built(net.cables).reduce((s, c) => s + c.lengthKm * CABLE.maintenancePerKm, 0) +
        built(net.satellites).reduce((s, x) => s + SATELLITES[x.model].maintenance, 0)),
  )
}

export interface ConstructionResult {
  network: NetworkState
  completed: {
    kind:
      | 'mast'
      | 'node'
      | 'dataCenter'
      | 'home'
      | 'cable'
      | 'satellite'
      | 'dataCenterUpgrade'
      | 'homeUpgrade'
      | 'mastUpgrade'
    id: number
    /** Von der Upgrade-Automatik beauftragt (ohne Einzelmeldung) */
    auto?: boolean
  }[]
}

/** Ein Bautag: verbleibende Bautage herunterzählen. */
export function progressConstruction(net: NetworkState): ConstructionResult {
  const completed: ConstructionResult['completed'] = []
  const step = <T extends { id: number; buildDaysLeft: number }>(
    list: T[],
    kind: ConstructionResult['completed'][number]['kind'],
  ) =>
    list.some((x) => x.buildDaysLeft > 0)
      ? list.map((x) => {
          if (x.buildDaysLeft <= 0) return x
          if (x.buildDaysLeft === 1) completed.push({ kind, id: x.id })
          return { ...x, buildDaysLeft: x.buildDaysLeft - 1 }
        })
      : list
  const network: NetworkState = {
    ...net,
    masts: step(net.masts, 'mast'),
    nodes: step(net.nodes, 'node'),
    dataCenters: step(net.dataCenters, 'dataCenter'),
    homes: step(net.homes, 'home'),
    cables: step(net.cables, 'cable'),
    satellites: step(net.satellites, 'satellite'),
  }
  // Ausbaustufen der Rechenzentren
  if (network.dataCenters.some((d) => d.upgradeDaysLeft > 0)) {
    network.dataCenters = network.dataCenters.map((d) => {
      if (d.upgradeDaysLeft <= 0) return d
      if (d.upgradeDaysLeft > 1) return { ...d, upgradeDaysLeft: d.upgradeDaysLeft - 1 }
      completed.push({ kind: 'dataCenterUpgrade', id: d.id })
      return { ...d, upgradeDaysLeft: 0, level: d.level + 1 }
    })
  }
  // Aufrüstung von Masten auf eine höhere Generation
  if (network.masts.some((m) => m.upgrade)) {
    network.masts = network.masts.map((m) => {
      if (!m.upgrade) return m
      if (m.upgrade.daysLeft > 1) return { ...m, upgrade: { ...m.upgrade, daysLeft: m.upgrade.daysLeft - 1 } }
      completed.push({ kind: 'mastUpgrade', id: m.id, auto: m.upgrade.auto })
      return { ...m, generation: m.upgrade.generation, upgrade: null }
    })
  }
  // Upgrades der Ortsnetze (neue Technik oder höherer Ausbaugrad)
  if (network.homes.some((h) => h.upgrade)) {
    network.homes = network.homes.map((h) => {
      if (!h.upgrade) return h
      if (h.upgrade.daysLeft > 1) return { ...h, upgrade: { ...h.upgrade, daysLeft: h.upgrade.daysLeft - 1 } }
      completed.push({ kind: 'homeUpgrade', id: h.id, auto: h.upgrade.auto })
      return { ...h, technology: h.upgrade.technology, degree: h.upgrade.degree, upgrade: null }
    })
  }
  return { network, completed }
}
