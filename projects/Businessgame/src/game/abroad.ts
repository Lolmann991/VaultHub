/**
 * Automatischer Ausbau im Ausland (konzept/02-spielfunktionen.md, Abschnitt 8.3): Ein Generalunternehmer
 * baut ein ganzes Land gegen eine feste Monatsrate aus. Die Abdeckung (network/managed.ts) steigt nach
 * und nach, die größten Städte zuerst. Reine Funktionen.
 */
import { ABROAD } from './data/automation'
import { HOME_DEMAND, HOME_TECH, HOME_TECH_ORDER, type HomeTech } from './data/home'
import { MAST_GENERATIONS, MASTS, type MastGeneration } from './data/network'
import { HOME_COUNTRY, isCityUnlocked, phaseIndex } from './data/regions'
import { householdsOf, type City } from './geo'
import { effectiveHomePrice, homeOfferFor } from './home/pricing'
import { demandPriceIndex, localPriceFactor, priceIndexFor } from './market'
import { addMessage } from './messages'
import { imageDemandFactor, revenueFactor } from './mobile/demand'
import { offerFor } from './mobile/pricing'
import { citiesByCountry, countryCities } from './network/managed'
import { scaledCost } from './network/tech'
import { recomputeNetwork } from './network/topology'
import type { AbroadCountry, NetworkState } from './network/types'
import { supplyOf } from './regions'
import type { GameState } from './state'
import type { GameWorld } from './world'

const DAYS_PER_MONTH = 365 / 12
/** Netz neu berechnen, sobald der Fortschritt eine dieser Stufen überschreitet (spart Rechenzeit) */
const PROGRESS_STEPS = 50

export type AbroadError =
  | 'locked'
  | 'homeCountry'
  | 'region'
  | 'noCities'
  | 'active'
  | 'maxParallel'
  | 'ownNetwork'
  | 'needsResearch'
  | 'notActive'
  | 'done'
export type AbroadResult = { ok: true; state: GameState } | { ok: false; error: AbroadError }

/** Auslandsausbau erforscht und Region `ABROAD.unlockPhase` (Europa) erreicht? */
export function abroadUnlocked(state: GameState): boolean {
  return (
    state.network.tech.features.includes('autoAbroad') &&
    phaseIndex(state.regions.phase) >= phaseIndex(ABROAD.unlockPhase)
  )
}

export interface CountryStats {
  iso: string
  /** Einwohner der spielbaren Städte */
  population: number
  cities: number
  /** Schon mit eigenem Netz versorgter Anteil (Mobilfunk und Heiminternet) */
  ownSupply: number
  priceIndex: number
}

/** Alle Länder, die für den Auslandsausbau infrage kommen (ohne Deutschland), mit Kennzahlen. */
export function abroadCountries(state: GameState, world: GameWorld): CountryStats[] {
  const result: CountryStats[] = []
  for (const [iso, cities] of citiesByCountry(world)) {
    if (iso === HOME_COUNTRY || !isCityUnlocked({ state: iso }, state.regions.phase)) continue
    result.push(countryStats(state, iso, cities))
  }
  return result
}

function countryStats(state: GameState, iso: string, cities: readonly City[]): CountryStats {
  const supply = supplyOf(ownNetwork(state.network, iso), cities, () => true)
  return {
    iso,
    population: supply.population,
    cities: cities.length,
    ownSupply: supply.share,
    priceIndex: priceIndexFor(state.market, iso),
  }
}

/** Netz ohne den Auftrag für dieses Land (damit die eigene Versorgung nicht doppelt zählt). */
function ownNetwork(net: NetworkState, iso: string): NetworkState {
  return net.abroad.some((c) => c.iso === iso)
    ? { ...net, derived: { ...net.derived, managedHomes: {} } }
    : net
}

export interface AbroadQuote {
  iso: string
  population: number
  generation: MastGeneration
  homeTech: HomeTech
  totalCost: number
  totalDays: number
  monthlyFee: number
  /** Betriebskosten pro Monat nach dem Ausbau */
  operatingFee: number
  /** Geschätzte Tarifeinnahmen pro Monat nach dem Ausbau (mit den heutigen Tarifen und Preisen) */
  revenue: number
  /** revenue − Betriebskosten */
  profit: number
}

function bestOf<T>(order: readonly T[], available: readonly T[]): T | undefined {
  return [...available].sort((a, b) => order.indexOf(b) - order.indexOf(a))[0]
}

/** Angebot des Generalunternehmers für ein Land. Ohne Technik-Angabe: beste erforschte Heiminternet-Technik. */
export function abroadQuote(
  state: GameState,
  world: GameWorld,
  iso: string,
  homeTech?: HomeTech,
): { ok: true; quote: AbroadQuote } | { ok: false; error: AbroadError } {
  if (!abroadUnlocked(state)) return { ok: false, error: 'locked' }
  if (iso === HOME_COUNTRY) return { ok: false, error: 'homeCountry' }
  if (!isCityUnlocked({ state: iso }, state.regions.phase)) return { ok: false, error: 'region' }
  const cities = countryCities(world, iso)
  if (cities.length === 0) return { ok: false, error: 'noCities' }
  const tech = state.network.tech
  const generation = bestOf(MAST_GENERATIONS, tech.mastGenerations) ?? '2G'
  const home = homeTech ?? bestOf(HOME_TECH_ORDER, tech.homeTechs) ?? 'dsl'
  if (!tech.homeTechs.includes(home)) return { ok: false, error: 'needsResearch' }

  const stats = countryStats(state, iso, cities)
  const need = Math.max(0.1, 1 - stats.ownSupply)
  const people = stats.population * ABROAD.mobileCoverage
  const households = cities.reduce((s, c) => s + householdsOf(c), 0) * ABROAD.homeDegree
  const mast = MASTS[generation]
  const mobileCost = scaledCost(
    ((people * ABROAD.plannedMobileShare) / (mast.capacity * tech.mastCapacity)) * mast.cost,
    tech,
    'mast',
  )
  const homeCost = scaledCost(households * HOME_TECH[home].costPerHousehold, tech, 'home')
  const dcCost = scaledCost(
    (people * ABROAD.plannedMobileShare + households * ABROAD.plannedHomeShare) *
      ABROAD.dataCenterPerCustomer,
    tech,
    'dataCenter',
  )
  const priceFactor = 1 - ABROAD.priceWeight + ABROAD.priceWeight * stats.priceIndex
  const totalCost = Math.round((mobileCost + homeCost + dcCost) * ABROAD.premium * priceFactor * need)
  const months = Math.min(
    ABROAD.maxMonths,
    (ABROAD.baseMonths + (stats.population / 10_000_000) * ABROAD.monthsPerTenMillion) * Math.max(0.3, need),
  )
  const totalDays = Math.max(30, Math.round(months * DAYS_PER_MONTH * tech.buildTime))
  const operatingFee = Math.round(totalCost * ABROAD.operatingShare * tech.maintenance)
  const revenue = estimatedRevenue(state, cities, iso, generation, home)
  return {
    ok: true,
    quote: {
      iso,
      population: stats.population,
      generation,
      homeTech: home,
      totalCost,
      totalDays,
      monthlyFee: Math.round(totalCost / (totalDays / DAYS_PER_MONTH)),
      operatingFee,
      revenue,
      profit: revenue - operatingFee,
    },
  }
}

/** Tarifeinnahmen pro Monat bei vollem Ausbau, mit den heutigen Tarifen (Heiminternet ohne Leitungsmiete). */
export function estimatedRevenue(
  state: GameState,
  cities: readonly City[],
  iso: string,
  generation: MastGeneration,
  homeTech: HomeTech,
): number {
  const index = demandPriceIndex(state.market, iso)
  const factor = localPriceFactor(state.market, iso)
  const image = imageDemandFactor(state.image)
  const population = cities.reduce((s, c) => s + c.population, 0)
  const households = cities.reduce((s, c) => s + householdsOf(c, HOME_DEMAND.personsPerHousehold), 0)

  const mobile = offerFor(state.mobile.tariffs, generation, index)
  let mobilePrice = 0
  for (const t of state.mobile.tariffs)
    mobilePrice += (mobile.shares.get(t.id) ?? 0) * t.price * factor * revenueFactor(t)
  const mobileRevenue = population * ABROAD.mobileCoverage * mobile.adoption * image * mobilePrice

  const spec = HOME_TECH[homeTech]
  const home = homeOfferFor(state.home.tariffs, spec.speedMbit, index, 0)
  let homePrice = 0
  for (const t of state.home.tariffs) {
    const share = home.shares.get(t.id) ?? 0
    homePrice += share * (effectiveHomePrice(t, 0, false) * factor - spec.lineCostPerCustomer)
  }
  const homeRevenue = households * ABROAD.homeDegree * home.adoption * image * homePrice
  return Math.round(mobileRevenue + homeRevenue)
}

/** Warum kann dieses Land gerade nicht beauftragt werden? null = möglich (Geld wird nicht vorab geprüft). */
export function abroadBlocker(state: GameState, world: GameWorld, iso: string): AbroadError | null {
  if (!abroadUnlocked(state)) return 'locked'
  if (state.network.abroad.some((c) => c.iso === iso)) return 'active'
  if (state.network.abroad.filter((c) => c.doneDay === null).length >= ABROAD.maxParallel)
    return 'maxParallel'
  const cities = countryCities(world, iso)
  if (cities.length > 0 && countryStats(state, iso, cities).ownSupply >= ABROAD.maxOwnSupply)
    return 'ownNetwork'
  return null
}

/** Auftrag für den automatischen Ausbau eines Landes. Die Rate läuft ab heute, abgerechnet zum Monatsende. */
export function startAbroad(
  state: GameState,
  world: GameWorld,
  iso: string,
  homeTech?: HomeTech,
): AbroadResult {
  const q = abroadQuote(state, world, iso, homeTech)
  if (!q.ok) return q
  const blocker = abroadBlocker(state, world, iso)
  if (blocker) return { ok: false, error: blocker }
  const country: AbroadCountry = {
    iso,
    startDay: state.day,
    progress: 0,
    totalDays: q.quote.totalDays,
    totalCost: q.quote.totalCost,
    monthlyFee: q.quote.monthlyFee,
    operatingFee: q.quote.operatingFee,
    generation: q.quote.generation,
    homeTech: q.quote.homeTech,
    paused: false,
    doneDay: null,
  }
  const next: GameState = {
    ...state,
    network: { ...state.network, abroad: [...state.network.abroad, country] },
  }
  return {
    ok: true,
    state: addMessage(next, 'success', 'abroadStarted', {
      country: iso,
      months: Math.round(q.quote.totalDays / DAYS_PER_MONTH),
    }),
  }
}

/** Ausbau anhalten oder fortsetzen. Angehalten läuft keine Rate, aber der Betrieb des fertigen Teils. */
export function toggleAbroadPause(state: GameState, iso: string): AbroadResult {
  const country = state.network.abroad.find((c) => c.iso === iso)
  if (!country) return { ok: false, error: 'notActive' }
  if (country.doneDay !== null) return { ok: false, error: 'done' }
  const paused = !country.paused
  const next: GameState = {
    ...state,
    network: {
      ...state.network,
      abroad: state.network.abroad.map((c) => (c.iso === iso ? { ...c, paused } : c)),
    },
  }
  return {
    ok: true,
    state: addMessage(next, 'info', paused ? 'abroadPaused' : 'abroadResumed', { country: iso }),
  }
}

/** Monatsrate (im Bau) und Betriebskosten (fertiger Anteil) eines Landes pro Tag. */
export function abroadDailyCost(country: AbroadCountry): number {
  const building = country.doneDay === null && !country.paused ? country.monthlyFee : 0
  return (building + country.operatingFee * country.progress) / DAYS_PER_MONTH
}

/** Täglich: Fortschritt, Kosten anrechnen, Fertigstellung melden; Netz neu rechnen, wenn sich viel getan hat. */
export function advanceAbroad(state: GameState, world: GameWorld): GameState {
  const list = state.network.abroad
  if (list.length === 0) return state
  let due = state.automation.abroadDue
  let changed = false
  const finished: string[] = []
  const abroad = list.map((c) => {
    due += abroadDailyCost(c)
    if (c.doneDay !== null || c.paused) return c
    const progress = Math.min(1, c.progress + 1 / c.totalDays)
    if (Math.floor(progress * PROGRESS_STEPS) !== Math.floor(c.progress * PROGRESS_STEPS)) changed = true
    if (progress >= 1) {
      finished.push(c.iso)
      changed = true
      return { ...c, progress: 1, doneDay: state.day }
    }
    return { ...c, progress }
  })
  let next: GameState = {
    ...state,
    network: { ...state.network, abroad },
    automation: { ...state.automation, abroadDue: due },
  }
  if (changed) next = { ...next, network: recomputeNetwork(next.network, world) }
  for (const iso of finished) next = addMessage(next, 'success', 'abroadDone', { country: iso })
  return next
}
