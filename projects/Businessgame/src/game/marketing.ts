import { CAMPAIGNS, MARKETING, type CampaignType } from './data/marketing'
import { phaseIndex, phaseOfArea, type RegionPhase } from './data/regions'
import { spend } from './finance'
import type { City } from './geo'
import { countryOf } from './market'
import { addMessage } from './messages'
import { citiesById } from './mobile/demand'
import { marketingCostFactor } from './partners'
import type { GameState } from './state'
import type { GameWorld } from './world'

/** Marketing-Kampagne für ein Gebiet (Bundesland „DE-NI“ oder Land „DE“, „FR“ …). */
export interface Campaign {
  id: number
  type: CampaignType
  area: string
  startDay: number
  /** Erster Tag ohne Kampagne */
  endDay: number
  cost: number
}

export interface MarketingState {
  nextId: number
  campaigns: Campaign[]
}

export function createMarketingState(): MarketingState {
  return { nextId: 1, campaigns: [] }
}

/** Gehört die Stadt zum Gebiet? (Bundesland-Code oder Ländercode) */
export function cityInArea(city: Pick<City, 'state'>, area: string): boolean {
  return city.state === area || countryOf(city) === area
}

/** Ist das Gebiet in dieser Phase spielbar? (Ein Land zählt, sobald es ganz freigeschaltet ist.) */
export function isAreaUnlocked(area: string, phase: RegionPhase): boolean {
  return phaseIndex(phaseOfArea(area)) <= phaseIndex(phase)
}

export function areaPopulation(world: GameWorld, area: string): number {
  let sum = 0
  for (const c of world.cities) if (cityInArea(c, area)) sum += c.population
  return sum
}

/** Kosten einer Kampagne (inkl. Partner-Rabatt). */
export function campaignCost(
  state: GameState,
  world: GameWorld,
  type: CampaignType,
  area: string,
  weeks: number,
): number {
  const spec = CAMPAIGNS[type]
  const weekly = Math.max(spec.minWeekly, (spec.costPerMillionWeek * areaPopulation(world, area)) / 1e6)
  return Math.round(weekly * weeks * marketingCostFactor(state))
}

export function activeCampaigns(state: Pick<GameState, 'marketing' | 'day'>): Campaign[] {
  return state.marketing.campaigns.filter((c) => c.startDay <= state.day && state.day < c.endDay)
}

export type CampaignError = 'area' | 'duration' | 'maxActive' | 'noMoney'
export type CampaignResult = { ok: true; state: GameState; id: number } | { ok: false; error: CampaignError }

/** Startet eine Kampagne ab heute; die Kosten werden sofort gebucht. */
export function startCampaign(
  state: GameState,
  world: GameWorld,
  type: CampaignType,
  area: string,
  weeks: number,
): CampaignResult {
  if (!isAreaUnlocked(area, state.regions.phase) || areaPopulation(world, area) <= 0)
    return { ok: false, error: 'area' }
  if (!MARKETING.durations.includes(weeks)) return { ok: false, error: 'duration' }
  if (activeCampaigns(state).length >= MARKETING.maxActive) return { ok: false, error: 'maxActive' }
  const cost = campaignCost(state, world, type, area, weeks)
  const paid = spend(state, 'marketing', cost)
  if (!paid) return { ok: false, error: 'noMoney' }
  const id = paid.marketing.nextId
  const campaign: Campaign = { id, type, area, startDay: state.day, endDay: state.day + weeks * 7, cost }
  return {
    ok: true,
    id,
    state: { ...paid, marketing: { nextId: id + 1, campaigns: [...paid.marketing.campaigns, campaign] } },
  }
}

/** Nachfrage-Bonus je Gebiet aus allen laufenden Kampagnen (noch nicht gedeckelt). */
export function campaignBoosts(state: Pick<GameState, 'marketing' | 'day'>): Record<string, number> {
  const boosts: Record<string, number> = {}
  for (const c of activeCampaigns(state))
    boosts[c.area] = (boosts[c.area] ?? 0) + CAMPAIGNS[c.type].demandBoost
  return boosts
}

/** Nachfrage-Faktor einer Stadt durch Kampagnen (1 = keine Kampagne). */
export function campaignFactor(boosts: Record<string, number>, city: Pick<City, 'state'>): number {
  const b = (boosts[city.state] ?? 0) + (city.state.length > 2 ? (boosts[countryOf(city)] ?? 0) : 0)
  return 1 + Math.min(MARKETING.maxBoost, b)
}

/**
 * Anteil der eigenen Kunden im Gebiet (Gewicht für den Image-Gewinn). Ohne Kunden zählt jede Kampagne voll:
 * Am Anfang prägt Werbung das Bild der Firma.
 */
function customerShareIn(state: GameState, world: GameWorld, area: string): number {
  const cities = citiesById(world)
  let inArea = 0
  let total = 0
  for (const table of [state.mobile.customers, state.home.customers]) {
    for (const [cityId, byTariff] of Object.entries(table)) {
      let n = 0
      for (const v of Object.values(byTariff)) n += v
      total += n
      const city = cities.get(Number(cityId))
      if (city && cityInArea(city, area)) inArea += n
    }
  }
  return total < 1 ? 1 : inArea / total
}

/** Ein Marketing-Tag: Image steigt durch laufende Kampagnen, beendete Kampagnen melden sich ab. */
export function advanceMarketing(state: GameState, world: GameWorld): GameState {
  if (state.marketing.campaigns.length === 0) return state
  let image = state.image
  for (const c of activeCampaigns(state)) {
    const gain = (CAMPAIGNS[c.type].imagePerWeek / 7) * customerShareIn(state, world, c.area)
    image += gain * (1 - image)
  }
  let next: GameState = { ...state, image: Math.min(1, image) }
  for (const c of state.marketing.campaigns) {
    if (c.endDay === state.day + 1) {
      next = addMessage(next, 'info', 'campaignEnded', { campaign: c.type, area: c.area })
    }
  }
  // Alte Kampagnen aufräumen
  const finished = next.marketing.campaigns.filter((c) => c.endDay <= next.day)
  if (finished.length > MARKETING.keepFinished) {
    const drop = new Set(finished.slice(0, finished.length - MARKETING.keepFinished).map((c) => c.id))
    next = {
      ...next,
      marketing: { ...next.marketing, campaigns: next.marketing.campaigns.filter((c) => !drop.has(c.id)) },
    }
  }
  return next
}
