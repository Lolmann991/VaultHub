import { HOME_DEMAND, HOME_TECH } from '../data/home'
import { dataCenterShare, type DataCenterShare } from '../customers/capacity'
import { flowCity, isRotationDay, rotationEvery, type FlowRow } from '../customers/flow'
import { BALANCING } from '../data/balancing'
import {
  averageSatisfaction,
  combineSatisfaction,
  congestionFactor,
  priceScore,
  type Satisfaction,
} from '../customers/satisfaction'
import { cityCustomers, totalCustomers, type CustomerTable } from '../customers/types'
import { countryOf, demandPriceIndex, localPriceFactor, type MarketState } from '../market'
import { citiesById, imageDemandFactor, sumTargets } from '../mobile/demand'
import type { HomeArea, NetworkState } from '../network/types'
import type { City } from '../geo'
import type { GameWorld } from '../world'
import { comboShareOf, effectiveHomePrice, homeMarketValue, homeOfferFor } from './pricing'
import type { HomeState, HomeTariff } from './types'

export interface HomeDemandContext {
  net: NetworkState
  world: GameWorld
  market: MarketState
  image: number
  /** Mobilfunkkunden je Stadt (für den Kombi-Rabatt) */
  mobileCustomers: CustomerTable
  dataCenter?: DataCenterShare
  /** Nachfrage-Faktor je Stadt (Marketing, Ereignisse); ohne Angabe 1 */
  boost?: (city: City) => number
  /** Schon berechnete Ziele je Stadt (`homeCityTargets()` mit demselben Kontext), spart eine Rechnung */
  targets?: Map<number, number>
  /** Spieltag für die rollierende Aktualisierung (`isRotationDay()`); ohne Angabe jede Stadt täglich */
  day?: number
}

/**
 * Ortsnetze, die online sind (fertig gebaut und bis zum Rechenzentrum verbunden), nach Stadt. Dazu die
 * Fremdnetze aus dem Auslandsausbau als gedachte Ortsnetze (ID = −Stadt-ID), wo das eigene schlechter ist.
 */
export function onlineHomeAreas(net: NetworkState): Map<number, HomeArea> {
  const online = new Set(net.derived.onlineHomes)
  const areas = new Map(net.homes.filter((h) => online.has(h.id)).map((h) => [h.cityId, h]))
  for (const [idText, m] of Object.entries(net.derived.managedHomes ?? {})) {
    const cityId = Number(idText)
    const own = areas.get(cityId)
    if (own && own.degree >= m.degree) continue
    areas.set(cityId, {
      id: -cityId,
      cityId,
      lat: 0,
      lon: 0,
      households: m.households,
      technology: m.technology,
      degree: m.degree,
      buildDaysLeft: 0,
      upgrade: null,
    })
  }
  return areas
}

/** Zufriedenheit mit einem Heiminternet-Tarif. */
export function homeSatisfactionOf(
  t: HomeTariff,
  area: Pick<HomeArea, 'technology'>,
  priceIndex: number,
  comboShare: number,
  congestion: number,
  image: number,
): Satisfaction {
  const value = homeMarketValue(t, priceIndex)
  const price = priceScore(effectiveHomePrice(t, comboShare) / value)
  return combineSatisfaction(price, HOME_TECH[area.technology].quality, congestion, image)
}

/** Zielkunden je Stadt: angeschlossene Haushalte × Nachfrage × Image (ohne Rechenzentrums-Grenze). */
export function homeCityTargets(home: HomeState, ctx: HomeDemandContext): Map<number, number> {
  const cities = citiesById(ctx.world)
  const imageFactor = imageDemandFactor(ctx.image)
  const targets = new Map<number, number>()
  for (const [cityId, area] of onlineHomeAreas(ctx.net)) {
    const city = cities.get(cityId)
    if (!city) continue
    const combo = comboShareOf(cityCustomers(ctx.mobileCustomers, cityId), city.population)
    const offer = homeOfferFor(
      home.tariffs,
      HOME_TECH[area.technology].speedMbit,
      demandPriceIndex(ctx.market, countryOf(city)),
      combo,
    )
    targets.set(
      cityId,
      area.households * area.degree * offer.adoption * imageFactor * (ctx.boost?.(city) ?? 1),
    )
  }
  return targets
}

/** Ein Tag Heiminternet-Kunden je Stadt und Tarif, dazu Einnahmen und Leitungsmiete. */
export function updateHomeCustomers(home: HomeState, ctx: HomeDemandContext): HomeState {
  const cities = citiesById(ctx.world)
  const areas = onlineHomeAreas(ctx.net)
  const targets = ctx.targets ?? homeCityTargets(home, ctx)
  const dc =
    ctx.dataCenter ??
    dataCenterShare(totalCustomers(home.customers), sumTargets(targets), ctx.net.derived.dataCenterCapacity)
  const congestion = congestionFactor(dc.load)
  const term = new Map(home.tariffs.map((t) => [t.id, HOME_DEMAND.termChurnFactor[t.termMonths] ?? 1]))

  const customers: CustomerTable = {}
  const status: HomeState['cities'] = {}
  const revenueDays = { ...home.revenueDays }
  const setupFees = { ...home.setupFees }
  const monthlyRate: Record<number, number> = {}
  let lineCostDays = home.lineCostDays
  const month = { ...home.month, lost: { ...home.month.lost } }

  const tariffOf = new Map(home.tariffs.map((t) => [t.id, t]))
  const cityIds = new Set([...Object.keys(home.customers).map(Number), ...areas.keys()])
  // Ohne Spieltag (Tests, Vorschau) rechnet jede Stadt täglich
  const every = ctx.day === undefined ? 1 : rotationEvery(cityIds.size, BALANCING.customerCitiesPerDay)
  for (const cityId of cityIds) {
    const city = cities.get(cityId)
    if (!city) continue
    const area = areas.get(cityId)
    const noService = !area
    const factor = localPriceFactor(ctx.market, countryOf(city))
    const combo = comboShareOf(cityCustomers(ctx.mobileCustomers, cityId), city.population)
    const kept = home.customers[cityId]
    if (kept && !isRotationDay(cityId, ctx.day, every)) {
      // Heute nicht dran: Kunden bleiben, Einnahmen und Leitungsmiete laufen weiter
      let keptTotal = 0
      for (const idText in kept) {
        const id = Number(idText)
        const t = tariffOf.get(id)
        if (!t) continue
        const perDay = kept[id]! * effectiveHomePrice(t, combo, false) * factor
        revenueDays[id] = (revenueDays[id] ?? 0) + perDay
        monthlyRate[id] = (monthlyRate[id] ?? 0) + perDay
        keptTotal += kept[id]!
      }
      if (area) lineCostDays += keptTotal * HOME_TECH[area.technology].lineCostPerCustomer * factor
      customers[cityId] = kept
      const st = home.cities[cityId]
      if (st) status[cityId] = st
      continue
    }
    const index = demandPriceIndex(ctx.market, countryOf(city))
    const lineMbit = area ? HOME_TECH[area.technology].speedMbit : 0
    const offer = homeOfferFor(home.tariffs, lineMbit, index, combo)
    const want = noService ? 0 : (targets.get(cityId) ?? 0) * dc.scale
    const before = home.customers[cityId] ?? {}

    const rows: FlowRow[] = []
    for (const t of home.tariffs) {
      const current = before[t.id] ?? 0
      const share = offer.shares.get(t.id) ?? 0
      if (current <= 0 && share <= 0) continue
      rows.push({
        tariffId: t.id,
        current,
        target: want * share,
        sat: homeSatisfactionOf(t, area ?? { technology: 'dsl' }, index, combo, congestion, ctx.image),
        termFactor: term.get(t.id) ?? 1,
      })
    }
    const { after, gains } = flowCity(rows, want, noService, HOME_DEMAND, month, kept ? every : 1)

    let cityTotal = 0
    for (const [idText, n] of Object.entries(after)) {
      const id = Number(idText)
      const t = tariffOf.get(id)!
      const perDay = n * effectiveHomePrice(t, combo, false) * factor
      revenueDays[id] = (revenueDays[id] ?? 0) + perDay
      monthlyRate[id] = (monthlyRate[id] ?? 0) + perDay
      cityTotal += n
    }
    for (const [idText, n] of Object.entries(gains)) {
      const t = tariffOf.get(Number(idText))!
      setupFees[t.id] = (setupFees[t.id] ?? 0) + n * t.setupFee * factor
    }
    // Leitungsmiete folgt wie die Tarifpreise der Kaufkraft des Landes
    if (area) lineCostDays += cityTotal * HOME_TECH[area.technology].lineCostPerCustomer * factor
    if (Object.keys(after).length) customers[cityId] = after
    if (area) {
      const weighted = averageSatisfaction(
        rows.map((r) => [
          r.sat,
          cityTotal >= 1 ? (after[r.tariffId] ?? 0) : (offer.shares.get(r.tariffId) ?? 0),
        ]),
      )
      if (weighted) status[cityId] = { satisfaction: weighted, utilization: dc.load }
    }
  }
  return { ...home, customers, revenueDays, setupFees, lineCostDays, monthlyRate, cities: status, month }
}

/** Einnahmen eines Monats: Grundgebühren, Router-Miete, Kombi-Rabatte und Einrichtungsgebühren. */
export function homeRevenue(home: HomeState, daysInMonth: number): number {
  let sum = 0
  for (const v of Object.values(home.revenueDays)) sum += v / daysInMonth
  for (const v of Object.values(home.setupFees)) sum += v
  return Math.round(sum)
}

/** Leitungsmiete eines Monats (positiver Betrag). */
export function homeLineCost(home: HomeState, daysInMonth: number): number {
  return Math.round(home.lineCostDays / daysInMonth)
}

export function totalHomeCustomers(home: HomeState): number {
  return totalCustomers(home.customers)
}

/** Schätzung für die Anzeige: Einnahmen pro Monat (30 Tage) beim heutigen Stand, ohne Einrichtungsgebühren. */
export function estimatedHomeRevenue(home: HomeState, tariffId?: number): number {
  let sum = 0
  for (const [id, v] of Object.entries(home.monthlyRate))
    if (tariffId === undefined || Number(id) === tariffId) sum += v
  return Math.round(sum)
}
