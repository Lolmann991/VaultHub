import type { ModifierKind } from '../data/events'
import { AUCTION } from '../data/events'
import { MASTS, type BuildKind, type MastGeneration } from '../data/network'
import { PARTNERS_BY_ID } from '../data/partners'
import { RESEARCH_BY_ID } from '../data/research'
import type { GameState } from '../state'
import { baseTech, type NetworkState, type NetworkTech } from './types'

/** Was außer der Forschung auf den Technikstand wirkt. */
export interface TechExtras {
  /** IDs der Partnerfirmen unter Vertrag */
  partners?: readonly string[]
  /** Erworbene Frequenzlizenzen (Mast-Generationen) */
  licenses?: readonly string[]
  /** Laufende Ereignis-Wirkungen */
  modifiers?: readonly { kind: ModifierKind; factor: number }[]
}

/** Generationen, die zusätzlich zur Forschung eine Frequenzlizenz brauchen */
export const LICENSED_GENERATIONS: readonly MastGeneration[] = [AUCTION.generation]

/** Technikstand aus abgeschlossenen Forschungen, Partnerverträgen, Lizenzen und Ereignissen. */
export function techOf(done: readonly string[], extras: TechExtras = {}): NetworkTech {
  const tech = baseTech()
  for (const id of done) {
    for (const e of RESEARCH_BY_ID[id]?.effects ?? []) {
      switch (e.kind) {
        case 'mastGeneration':
          if (!tech.mastGenerations.includes(e.generation)) tech.mastGenerations.push(e.generation)
          break
        case 'homeTech':
          if (!tech.homeTechs.includes(e.tech)) tech.homeTechs.push(e.tech)
          break
        case 'dataCenterLevel':
          tech.maxDataCenterLevel = Math.max(tech.maxDataCenterLevel, e.level)
          break
        case 'mastCapacity':
          tech.mastCapacity *= e.factor
          break
        case 'cableCost':
          tech.cableCost *= e.factor
          break
        case 'buildTime':
          tech.buildTime *= e.factor
          break
        case 'maintenance':
          tech.maintenance *= e.factor
          break
        case 'satellite':
          if (!tech.satelliteModels.includes(e.model)) tech.satelliteModels.push(e.model)
          break
        case 'feature':
          if (!tech.features.includes(e.feature)) tech.features.push(e.feature)
          break
      }
    }
  }
  // Frequenzlizenzen: erforscht, aber ohne Lizenz nicht baubar
  const licenses = extras.licenses ?? []
  for (const g of LICENSED_GENERATIONS) {
    if (tech.mastGenerations.includes(g) && !licenses.includes(g)) {
      tech.mastGenerations = tech.mastGenerations.filter((x) => x !== g)
      tech.missingLicenses.push(g)
    }
  }
  for (const id of extras.partners ?? []) {
    for (const e of PARTNERS_BY_ID[id]?.effects ?? []) {
      if (e.kind === 'cost') tech.costs[e.target] *= e.factor
      else if (e.kind === 'time') tech.times[e.target] *= e.factor
      else if (e.kind === 'maintenance') tech.maintenance *= e.factor
    }
  }
  for (const m of extras.modifiers ?? []) {
    if (m.kind === 'maintenance') tech.maintenance *= m.factor
    else if (m.kind === 'buildTime') tech.buildTime *= m.factor
  }
  return tech
}

/** Technikstand eines Spielstands (Forschung, Partner, Lizenzen, laufende Ereignisse). */
export function techForState(state: Pick<GameState, 'research' | 'partners' | 'events'>): NetworkTech {
  return techOf(state.research.done, {
    partners: state.partners.contracts.map((c) => c.partnerId),
    licenses: state.events.licenses,
    modifiers: state.events.modifiers,
  })
}

type TimeTech = Pick<NetworkTech, 'buildTime'> & Partial<Pick<NetworkTech, 'times'>>

/** Bauzeit mit Forschungs-, Partner- und Ereignis-Faktoren (mindestens 1 Tag). */
export function scaledDays(days: number, tech: TimeTech, kind?: BuildKind): number {
  const partner = kind ? (tech.times?.[kind] ?? 1) : 1
  return Math.max(1, Math.round(days * tech.buildTime * partner))
}

/** Baukosten mit Partner-Rabatt (Kabel zusätzlich mit dem Forschungsbonus). */
export function scaledCost(
  cost: number,
  tech: Partial<Pick<NetworkTech, 'costs' | 'cableCost'>>,
  kind: BuildKind,
): number {
  const research = kind === 'cable' ? (tech.cableCost ?? 1) : 1
  return Math.round(cost * (tech.costs?.[kind] ?? 1) * research)
}

/** Kapazität eines Masts dieser Generation mit Forschungsbonus. */
export function mastCapacity(net: Pick<NetworkState, 'tech'>, generation: MastGeneration): number {
  return Math.round(MASTS[generation].capacity * net.tech.mastCapacity)
}
