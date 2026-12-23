import { HOME_DEGREES, HOME_TECH, HOME_TECH_ORDER, type HomeTech } from '../data/home'
import { spend } from '../finance'
import { householdsOf } from '../geo'
import type { GameState } from '../state'
import type { GameWorld } from '../world'
import type { BuildError, BuildResult } from './build'
import { scaledCost, scaledDays } from './tech'
import type { HomeArea, NetworkState, NetworkTech } from './types'

export interface HomeQuote {
  cost: number
  buildDays: number
}

/** Kosten und Bauzeit für eine bestimmte Zahl neu anzuschließender Haushalte. */
export function homeWorkQuote(
  technology: HomeTech,
  households: number,
  tech: Pick<NetworkTech, 'buildTime'> & Partial<Pick<NetworkTech, 'costs' | 'times'>> = { buildTime: 1 },
): HomeQuote {
  const spec = HOME_TECH[technology]
  return {
    cost: scaledCost(spec.costPerHousehold * households, tech, 'home'),
    buildDays: scaledDays(spec.baseDays + Math.ceil(households / spec.householdsPerDay), tech, 'home'),
  }
}

export function homeAreaOfCity(net: NetworkState, cityId: number): HomeArea | undefined {
  return net.homes.find((h) => h.cityId === cityId)
}

/**
 * Angebot für den Ausbau einer Stadt: Neubau oder Upgrade (bessere Technik baut alle Anschlüsse neu,
 * höherer Ausbaugrad mit gleicher Technik nur die zusätzlichen Haushalte).
 */
export function quoteHome(
  net: NetworkState,
  world: GameWorld,
  cityId: number,
  technology: HomeTech,
  degree: number,
): { ok: true; quote: HomeQuote; upgrade: boolean } | { ok: false; reason: BuildError } {
  const city = world.cities.find((c) => c.id === cityId)
  if (!city) return { ok: false, reason: 'notFound' }
  if (!net.tech.homeTechs.includes(technology)) return { ok: false, reason: 'needsResearch' }
  if (!(HOME_DEGREES as readonly number[]).includes(degree)) return { ok: false, reason: 'notAnUpgrade' }
  const households = householdsOf(city)
  const existing = homeAreaOfCity(net, cityId)
  if (!existing)
    return { ok: true, upgrade: false, quote: homeWorkQuote(technology, households * degree, net.tech) }

  if (existing.buildDaysLeft > 0) return { ok: false, reason: 'stillBuilding' }
  if (existing.upgrade) return { ok: false, reason: 'upgradeRunning' }
  const techUp = HOME_TECH_ORDER.indexOf(technology) - HOME_TECH_ORDER.indexOf(existing.technology)
  if (techUp < 0 || degree < existing.degree || (techUp === 0 && degree === existing.degree)) {
    return { ok: false, reason: 'notAnUpgrade' }
  }
  const work = techUp > 0 ? households * degree : households * (degree - existing.degree)
  return { ok: true, upgrade: true, quote: homeWorkQuote(technology, work, net.tech) }
}

/** Baut oder erweitert das Ortsnetz einer Stadt (Heiminternet). */
export function buildHome(
  state: GameState,
  world: GameWorld,
  cityId: number,
  technology: HomeTech,
  degree: number,
): BuildResult {
  const q = quoteHome(state.network, world, cityId, technology, degree)
  if (!q.ok) return q
  const paid = spend(state, 'construction', q.quote.cost)
  if (!paid) return { ok: false, reason: 'noMoney' }
  const net = paid.network
  if (q.upgrade) {
    const area = homeAreaOfCity(net, cityId)!
    const upgrade = { technology, degree, daysLeft: q.quote.buildDays }
    return {
      ok: true,
      id: area.id,
      cost: q.quote.cost,
      state: {
        ...paid,
        network: { ...net, homes: net.homes.map((h) => (h.id === area.id ? { ...h, upgrade } : h)) },
      },
    }
  }
  const city = world.cities.find((c) => c.id === cityId)!
  const id = net.nextId
  const area: HomeArea = {
    id,
    cityId,
    lat: city.lat,
    lon: city.lon,
    households: householdsOf(city),
    technology,
    degree,
    buildDaysLeft: q.quote.buildDays,
    upgrade: null,
  }
  return {
    ok: true,
    id,
    cost: q.quote.cost,
    state: { ...paid, network: { ...net, nextId: id + 1, homes: [...net.homes, area] } },
  }
}
