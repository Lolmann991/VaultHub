import { loanMonth } from './banking/loans'
import { advanceSubsidies, refreshSubsidyYear } from './banking/subsidies'
import { dayToDate, isFirstOfMonth } from './calendar'
import { BALANCING } from './data/balancing'
import { IMAGE, SATISFACTION } from './data/customers'
import { book, ledgerTotals, type LedgerCategory } from './finance'
import { addMessage } from './messages'
import { dataCenterShare } from './customers/capacity'
import { averageSatisfaction, problemsOf, type Satisfaction } from './customers/satisfaction'
import { emptyMonthStats } from './customers/types'
import {
  homeCityTargets,
  homeLineCost,
  homeRevenue,
  totalHomeCustomers,
  updateHomeCustomers,
} from './home/demand'
import {
  citiesById,
  mobileCityTargets,
  mobileRevenue,
  mobileServiceCost,
  monthLost,
  overallSatisfaction,
  sumTargets,
  totalMobileCustomers,
  updateMobileCustomers,
} from './mobile/demand'
import { maintenanceCost, progressConstruction } from './network/economy'
import { recomputeNetwork } from './network/topology'
import { advanceRegions } from './regions'
import { advanceEvents, eventDemandFactor } from './events'
import { advanceMarketing, campaignBoosts, campaignFactor } from './marketing'
import { partnerFees } from './partners'
import { advanceResearch } from './research'
import { advanceAbroad } from './abroad'
import { advanceAutoUpgrade, closeAutomationMonth } from './automation'
import { closeEquityMonth } from './equity'
import { advanceVictory } from './victory'
import type { GameState, MonthlyReport, SegmentReport } from './state'
import { worldWithGrowth, type GameWorld } from './world'
import type { City } from './geo'

/**
 * Rückt das Spiel um einen Tag vor. Reine Funktion: gibt einen neuen Zustand zurück.
 * Reihenfolge: Bau → Forschung → Upgrade-Automatik → Auslandsausbau → Marketing → Kunden (für den abgelaufenen Tag) → Datum → Förderung →
 * Regionen → Ereignisse → ggf. Monatsabschluss.
 * `baseWorld` = Weltdaten ohne Bevölkerungsänderungen aus Ereignissen (die werden hier angewendet).
 */
export function advanceDay(state: GameState, baseWorld: GameWorld): GameState {
  if (state.status !== 'running') return state
  let next = state
  const world = worldWithGrowth(baseWorld, state.events.growth)

  const { network, completed } = progressConstruction(next.network)
  next = { ...next, network }
  if (completed.length > 0) {
    next = { ...next, network: recomputeNetwork(next.network, world) }
    for (const c of completed) if (!c.auto) next = completionMessage(next, world, c)
  }

  next = advanceResearch(next, world)
  next = advanceAutoUpgrade(next, world)
  next = advanceAbroad(next, world)
  next = advanceMarketing(next, world)
  next = { ...updateCustomers(next, world), day: next.day + 1 }
  // Förderanträge zum neuen Tag entscheiden (Bescheid am Tag `decisionDay`)
  next = advanceSubsidies(next, world)
  next = advanceRegions(next, world)
  next = advanceVictory(next, world)
  next = advanceEvents(next, baseWorld)
  if (isFirstOfMonth(next.day)) next = closeMonth(next, worldWithGrowth(baseWorld, next.events.growth))
  return next
}

/**
 * Ein Tag Kundenbewegung für Mobilfunk und Heiminternet. Beide teilen sich die Rechenzentren:
 * Reicht die Kapazität nicht, werden die Ziele beider Sparten gleichmäßig gekürzt.
 */
function updateCustomers(state: GameState, world: GameWorld): GameState {
  const net = state.network
  const boost = demandBoost(state)
  const mobileCtx = { net: net.derived, world, market: state.market, image: state.image, boost }
  const homeCtx = {
    net,
    world,
    market: state.market,
    image: state.image,
    mobileCustomers: state.mobile.customers,
    boost,
  }
  const mobileTargets = mobileCityTargets(state.mobile, mobileCtx)
  const homeTargets = homeCityTargets(state.home, homeCtx)
  const dataCenter = dataCenterShare(
    totalMobileCustomers(state.mobile) + totalHomeCustomers(state.home),
    sumTargets(mobileTargets) + sumTargets(homeTargets),
    net.derived.dataCenterCapacity,
  )
  return {
    ...state,
    mobile: updateMobileCustomers(state.mobile, {
      ...mobileCtx,
      dataCenter,
      targets: mobileTargets,
      day: state.day,
    }),
    home: updateHomeCustomers(state.home, { ...homeCtx, dataCenter, targets: homeTargets, day: state.day }),
  }
}

/** Nachfrage-Faktor je Stadt aus Marketing-Kampagnen und laufenden Ereignissen. */
export function demandBoost(state: GameState): (city: City) => number {
  const boosts = campaignBoosts(state)
  const global = eventDemandFactor(state)
  return (city) => global * campaignFactor(boosts, city)
}

function completionMessage(
  state: GameState,
  world: GameWorld,
  c: ReturnType<typeof progressConstruction>['completed'][number],
): GameState {
  const cityName = (homeId: number) => {
    const area = state.network.homes.find((h) => h.id === homeId)
    return { area, city: citiesById(world).get(area?.cityId ?? -1)?.name ?? '?' }
  }
  switch (c.kind) {
    case 'cable':
      return state
    case 'home':
      return addMessage(state, 'success', 'homeDone', { city: cityName(c.id).city })
    case 'homeUpgrade': {
      const { area, city } = cityName(c.id)
      return addMessage(state, 'success', 'homeUpgradeDone', {
        city,
        tech: area?.technology ?? 'dsl',
        percent: Math.round((area?.degree ?? 0) * 100),
      })
    }
    case 'mastUpgrade': {
      const mast = state.network.masts.find((m) => m.id === c.id)
      return addMessage(state, 'success', 'mastUpgradeDone', { generation: mast?.generation ?? '2G' })
    }
    case 'satellite': {
      const sat = state.network.satellites.find((s) => s.id === c.id)
      return addMessage(state, 'success', 'satelliteLaunched', { model: sat?.model ?? 'sat1' })
    }
    case 'dataCenterUpgrade': {
      const dc = state.network.dataCenters.find((d) => d.id === c.id)
      return addMessage(state, 'success', 'dataCenterUpgradeDone', { level: dc?.level ?? 0 })
    }
    default:
      return addMessage(state, 'success', 'buildDone', { entity: c.kind })
  }
}

/** Rückt das Spiel um mehrere Tage vor (stoppt bei Insolvenz). */
export function advanceDays(state: GameState, days: number, world: GameWorld): GameState {
  let next = state
  for (let i = 0; i < days && next.status === 'running'; i++) next = advanceDay(next, world)
  return next
}

export interface MonthlyItem {
  category: LedgerCategory
  /** positiv = Einnahme, negativ = Ausgabe */
  amount: number
}

/**
 * Alle regelmäßigen Monatsposten. Hier docken spätere Systeme an (Internettarife, Kreditzinsen, Partner …).
 * Wird am 1. des Folgemonats für den abgelaufenen Monat aufgerufen.
 */
export function monthlyItems(state: GameState): MonthlyItem[] {
  const daysInMonth = dayToDate(state.day - 1).day
  const loans = loanMonth(state)
  return [
    { category: 'mobileTariffs', amount: mobileRevenue(state.mobile, daysInMonth) },
    { category: 'homeTariffs', amount: homeRevenue(state.home, daysInMonth) },
    { category: 'maintenance', amount: -maintenanceCost(state.network) },
    { category: 'lineRental', amount: -homeLineCost(state.home, daysInMonth) },
    {
      category: 'customerService',
      amount: -mobileServiceCost(state.mobile, daysInMonth, BALANCING.mobileServicePerCustomer),
    },
    { category: 'research', amount: -Math.round(state.research.spent) },
    { category: 'administration', amount: -BALANCING.monthlyAdministrationCost },
    { category: 'partners', amount: -partnerFees(state) },
    { category: 'abroad', amount: -Math.round(state.automation.abroadDue) },
    { category: 'automation', amount: -Math.round(state.automation.upgradeDue) },
    { category: 'interest', amount: -loans.interest },
    { category: 'loans', amount: -loans.principal },
  ]
}

/**
 * Monatsabschluss am 1. eines Monats: regelmäßige Posten buchen, Bericht für den Vormonat erstellen,
 * Buchungen zurücksetzen, Insolvenz prüfen.
 */
export function closeMonth(state: GameState, world: GameWorld): GameState {
  let next = state
  for (const item of monthlyItems(state)) next = book(next, item.category, item.amount)
  // Dividende aus dem Betriebsergebnis des Monats, Börsenkurs fortschreiben
  next = closeEquityMonth(next)
  const loans = loanMonth(state)
  next = { ...next, finance: { ...next.finance, loans: loans.loans } }
  for (const loan of loans.paidOff) next = addMessage(next, 'success', 'loanPaidOff', { amount: loan.amount })

  const prev = dayToDate(state.day - 1)
  const totals = ledgerTotals(next.ledger)
  const monthsInRed = next.money < 0 ? next.monthsInRed + 1 : 0
  const mobileReport = segmentReport(next.mobile, totalMobileCustomers(next.mobile))
  const homeReport = segmentReport(next.home, totalHomeCustomers(next.home))
  const satisfaction = combinedSatisfaction(next)
  const report: MonthlyReport = {
    year: prev.year,
    month: prev.month,
    ledger: next.ledger,
    income: totals.income,
    expenses: totals.expenses,
    net: totals.net,
    balance: next.money,
    monthsInRed,
    customers: mobileReport,
    homeCustomers: homeReport,
    debt: next.finance.loans.reduce((sum, l) => sum + l.balance, 0),
  }
  // Mundpropaganda: das Image nähert sich der Zufriedenheit der Kunden an
  const image = satisfaction
    ? Math.min(1, Math.max(0, next.image + (satisfaction.total - next.image) * IMAGE.monthlyDrift))
    : next.image
  next = {
    ...next,
    ledger: {},
    reports: [...next.reports, report],
    monthsInRed,
    image,
    mobile: { ...next.mobile, customerDays: {}, month: emptyMonthStats() },
    home: { ...next.home, revenueDays: {}, setupFees: {}, lineCostDays: 0, month: emptyMonthStats() },
    research: { ...next.research, spent: 0 },
  }
  next = refreshSubsidyYear(next)
  next = closeAutomationMonth(next)
  next = addMessage(next, totals.net >= 0 ? 'success' : 'info', 'monthClosed', {
    year: prev.year,
    month: prev.month,
    net: totals.net,
  })

  next = customerWarnings(next, world, satisfaction)

  if (monthsInRed >= BALANCING.bankruptcyMonthsInRed) {
    next = addMessage({ ...next, status: 'bankrupt' }, 'danger', 'bankrupt')
  } else if (monthsInRed > 0) {
    next = addMessage(next, 'warning', 'inRed', {
      months: monthsInRed,
      max: BALANCING.bankruptcyMonthsInRed,
    })
  }
  return next
}

function segmentReport(
  segment: Parameters<typeof overallSatisfaction>[0] & Parameters<typeof monthLost>[0],
  total: number,
): SegmentReport {
  return {
    total: Math.round(total),
    gained: Math.round(segment.month.gained),
    lost: Math.round(monthLost(segment)),
    satisfaction: total >= 1 ? (overallSatisfaction(segment)?.total ?? null) : null,
  }
}

/** Zufriedenheit aller Kunden beider Sparten (nach Kunden gewichtet), null ohne Kunden. */
export function combinedSatisfaction(state: GameState): Satisfaction | null {
  const m = totalMobileCustomers(state.mobile)
  const h = totalHomeCustomers(state.home)
  const parts: [Satisfaction, number][] = []
  const ms = m >= 1 ? overallSatisfaction(state.mobile) : null
  const hs = h >= 1 ? overallSatisfaction(state.home) : null
  if (ms) parts.push([ms, m])
  if (hs) parts.push([hs, h])
  return averageSatisfaction(parts)
}

/** Hinweise zum Monatsende: überlastete Städte und unzufriedene Kunden. */
function customerWarnings(state: GameState, world: GameWorld, satisfaction: Satisfaction | null): GameState {
  let next = state
  const cities = citiesById(world)
  const overloaded = Object.entries(state.mobile.cities)
    .filter(([, c]) => c.utilization > 1)
    .sort((a, b) => b[1].utilization - a[1].utilization)
  if (overloaded.length > 0) {
    const [id, worst] = overloaded[0]!
    next = addMessage(next, 'warning', 'overloaded', {
      count: overloaded.length,
      city: cities.get(Number(id))?.name ?? '?',
      percent: Math.round(worst.utilization * 100),
    })
  }
  const dcLoad = Object.values(state.home.cities)[0]?.utilization ?? 0
  if (overloaded.length === 0 && dcLoad > 1) {
    next = addMessage(next, 'warning', 'dataCenterFull', { percent: Math.round(dcLoad * 100) })
  }
  if (satisfaction && satisfaction.total < SATISFACTION.ok) {
    const reason = problemsOf(satisfaction)[0]
    next = addMessage(next, 'warning', 'unhappy', {
      percent: Math.round(satisfaction.total * 100),
      reason: reason ?? 'price',
    })
  }
  return next
}
