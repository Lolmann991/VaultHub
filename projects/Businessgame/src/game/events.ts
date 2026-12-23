import { COUNTRY_DATA } from './data/countries.generated'
import {
  AUCTION,
  EVENT_SETTINGS as S,
  EVENT_TYPES,
  EVENTS,
  type EventType,
  type ModifierKind,
} from './data/events'
import { HOME_COUNTRY, isCityUnlocked } from './data/regions'
import { book } from './finance'
import type { City } from './geo'
import { countryOf } from './market'
import { addMessage } from './messages'
import { citiesById } from './mobile/demand'
import { recomputeNetwork } from './network/topology'
import { nextRandom } from './rng'
import type { GameState } from './state'
import { refreshTech } from './techState'
import { worldWithGrowth, type GameWorld } from './world'

/** Ein eingetretenes Ereignis (für Nachrichten, Papier und Verlauf). */
export interface GameEvent {
  id: number
  day: number
  type: EventType | 'auctionResult'
  params: Record<string, string | number>
}

/** Zeitlich begrenzte Wirkung eines Ereignisses */
export interface EventModifier {
  kind: ModifierKind
  factor: number
  /** Erster Tag ohne Wirkung */
  untilDay: number
  eventId: number
}

/** Laufende Frequenzauktion */
export interface Auction {
  announcedDay: number
  /** Tag der Entscheidung */
  deadlineDay: number
  /** Gewählte Gebotsstufe (Index in AUCTION.bids) oder null = kein Gebot */
  bid: number | null
}

export interface EventsState {
  nextId: number
  /** Tag des letzten Zufallsereignisses */
  lastDay: number
  history: GameEvent[]
  modifiers: EventModifier[]
  /** Bevölkerungsfaktor je Stadt-ID (Neubaugebiete, Landflucht) */
  growth: Record<number, number>
  /** Erworbene Frequenzlizenzen (Mast-Generationen) */
  licenses: string[]
  auction: Auction | null
  /** Frühester Tag für die nächste Auktion */
  nextAuctionDay: number
}

export function createEventsState(): EventsState {
  return {
    nextId: 1,
    lastDay: 0,
    history: [],
    modifiers: [],
    growth: {},
    licenses: [],
    auction: null,
    nextAuctionDay: 0,
  }
}

/** Zufallszahl aus dem Spielstand ziehen (der Generator rückt weiter). */
function roll(state: GameState): [number, GameState] {
  const [value, rng] = nextRandom(state.rng)
  return [value, { ...state, rng }]
}

/** Mehrere Zufallszahlen nacheinander ziehen */
function rolls<N extends 1 | 2>(
  state: GameState,
  n: N,
): [N extends 1 ? [number] : [number, number], GameState] {
  const values: number[] = []
  let next = state
  for (let i = 0; i < n; i++) {
    const [v, s] = roll(next)
    values.push(v)
    next = s
  }
  return [values as N extends 1 ? [number] : [number, number], next]
}

function between(value: number, min: number, max: number): number {
  return min + value * (max - min)
}

/** Faktor aller laufenden Ereignisse auf die Nachfrage (Streaming-Boom, Wirtschaftskrise …) */
export function eventDemandFactor(state: Pick<GameState, 'events'>): number {
  return state.events.modifiers.filter((m) => m.kind === 'demand').reduce((f, m) => f * m.factor, 1)
}

/** Ereignis festhalten und Nachricht schicken. */
function record(
  state: GameState,
  type: GameEvent['type'],
  params: GameEvent['params'],
  kind: 'info' | 'warning' | 'success' = 'info',
): GameState {
  const ev = state.events
  const event: GameEvent = { id: ev.nextId, day: state.day, type, params }
  const next: GameState = {
    ...state,
    events: { ...ev, nextId: ev.nextId + 1, history: [...ev.history, event].slice(-S.keepHistory) },
  }
  return addMessage(next, kind, `events.${type}`, { ...params, event: event.id })
}

/**
 * Ein Ereignistag (nach dem Datumswechsel): abgelaufene Wirkungen beenden, Frequenzauktion,
 * ggf. ein Zufallsereignis. `world` = Weltdaten ohne Bevölkerungsänderungen.
 */
export function advanceEvents(state: GameState, world: GameWorld): GameState {
  let next = expireModifiers(state, world)
  next = advanceAuction(next, world)
  if (next.day < S.firstDay || next.day - next.events.lastDay < S.minGapDays) return next
  const [[r], afterRoll] = rolls(next, 1)
  next = afterRoll
  if (r >= S.dailyChance) return next
  return randomEvent(next, world)
}

function expireModifiers(state: GameState, world: GameWorld): GameState {
  const ev = state.events
  const ended = ev.modifiers.filter((m) => m.untilDay <= state.day)
  if (ended.length === 0) return state
  let next: GameState = {
    ...state,
    events: { ...ev, modifiers: ev.modifiers.filter((m) => m.untilDay > state.day) },
  }
  if (ended.some((m) => m.kind !== 'demand'))
    next = refreshTech(next, worldWithGrowth(world, next.events.growth))
  for (const m of ended) next = addMessage(next, 'info', 'events.modifierEnded', { modifier: m.kind })
  return next
}

// ---------------------------------------------------------------------------------------------------------
// Frequenzauktion

/** Gebot abgeben oder zurückziehen (null). Das Geld wird erst beim Zuschlag fällig. */
export function placeBid(state: GameState, bid: number | null): GameState | null {
  const a = state.events.auction
  if (!a || state.day >= a.deadlineDay) return null
  if (bid !== null && !AUCTION.bids[bid]) return null
  if (bid !== null && state.money < AUCTION.bids[bid]!.amount) return null
  return { ...state, events: { ...state.events, auction: { ...a, bid } } }
}

export function hasLicense(state: Pick<GameState, 'events'>, generation: string): boolean {
  return state.events.licenses.includes(generation)
}

function advanceAuction(state: GameState, world: GameWorld): GameState {
  const ev = state.events
  if (hasLicense(state, AUCTION.generation)) return state
  if (!ev.auction) {
    if (!state.research.done.includes(AUCTION.afterResearch) || state.day < ev.nextAuctionDay) return state
    const auction: Auction = {
      announcedDay: state.day,
      deadlineDay: state.day + AUCTION.biddingDays,
      bid: null,
    }
    return addMessage({ ...state, events: { ...ev, auction } }, 'info', 'events.auctionAnnounced', {
      days: AUCTION.biddingDays,
    })
  }
  if (state.day < ev.auction.deadlineDay) return state

  const bid = ev.auction.bid
  let next: GameState = {
    ...state,
    events: { ...ev, auction: null, nextAuctionDay: state.day + AUCTION.retryDays },
  }
  if (bid === null) return record(next, 'auctionResult', { result: 'skipped' })
  const offer = AUCTION.bids[bid]!
  const [[r], afterRoll] = rolls(next, 1)
  next = afterRoll
  if (r >= offer.chance)
    return record(next, 'auctionResult', { result: 'lost', amount: offer.amount }, 'warning')
  next = book(next, 'licenses', -offer.amount)
  next = { ...next, events: { ...next.events, licenses: [...next.events.licenses, AUCTION.generation] } }
  next = refreshTech(next, worldWithGrowth(world, next.events.growth))
  return record(next, 'auctionResult', { result: 'won', amount: offer.amount }, 'success')
}

// ---------------------------------------------------------------------------------------------------------
// Zufallsereignisse

type Applied = GameState | null

/** Wählt ein passendes Ereignis nach Gewicht und wendet es an. */
function randomEvent(state: GameState, world: GameWorld): GameState {
  let next: GameState = { ...state, events: { ...state.events, lastDay: state.day } }
  const candidates = EVENT_TYPES.filter((t) => applicable(next, t))
  const total = candidates.reduce((s, t) => s + EVENTS[t].weight, 0)
  if (total <= 0) return next
  const [[r], afterRoll] = rolls(next, 1)
  next = afterRoll
  let pick = r * total
  const type = candidates.find((t) => (pick -= EVENTS[t].weight) < 0) ?? candidates[candidates.length - 1]!
  return applyEvent(next, world, type) ?? next
}

function activeModifier(state: GameState, kind: ModifierKind): boolean {
  return state.events.modifiers.some((m) => m.kind === kind)
}

function applicable(state: GameState, type: EventType): boolean {
  switch (type) {
    case 'energyPrices':
      return !activeModifier(state, 'maintenance')
    case 'streamingBoom':
    case 'recession':
      return !activeModifier(state, 'demand')
    case 'permitBacklog':
      return !activeModifier(state, 'buildTime')
    default:
      return true
  }
}

/** Wendet ein bestimmtes Ereignis an (auch für Tests). null = nicht möglich (z. B. keine passende Stadt). */
export function applyEvent(state: GameState, world: GameWorld, type: EventType): Applied {
  switch (type) {
    case 'cityGrowth':
      return cityGrowth(state, world)
    case 'ruralExodus':
      return ruralExodus(state, world)
    case 'priceWar':
      return priceChange(state, world, -1)
    case 'priceRise':
      return priceChange(state, world, 1)
    case 'energyPrices':
      return addModifier(state, world, type, 'maintenance', S.energyPrices)
    case 'streamingBoom':
      return addModifier(state, world, type, 'demand', S.streamingBoom)
    case 'recession': {
      const s = addModifier(state, world, type, 'demand', S.recession)
      return scalePrice(s, HOME_COUNTRY, 1 - S.recession.pricePercent / 100)
    }
    case 'permitBacklog':
      return addModifier(state, world, type, 'buildTime', S.permitBacklog)
    case 'subsidyProgram': {
      const bonus = S.subsidyProgram
      const fin = state.finance
      const next: GameState = {
        ...state,
        finance: {
          ...fin,
          subsidyBonus: {
            broadband: fin.subsidyBonus.broadband + bonus.broadband,
            mobile: fin.subsidyBonus.mobile + bonus.mobile,
          },
        },
      }
      return record(next, type, { broadband: bonus.broadband, mobile: bonus.mobile }, 'success')
    }
  }
}

function addModifier(
  state: GameState,
  world: GameWorld,
  type: EventType,
  kind: ModifierKind,
  spec: { factor: number; days: number },
): GameState {
  const modifier: EventModifier = {
    kind,
    factor: spec.factor,
    untilDay: state.day + spec.days,
    eventId: state.events.nextId,
  }
  let next: GameState = {
    ...state,
    events: { ...state.events, modifiers: [...state.events.modifiers, modifier] },
  }
  if (kind !== 'demand') next = refreshTech(next, worldWithGrowth(world, next.events.growth))
  const percent = Math.round(Math.abs(spec.factor - 1) * 100)
  const tone = (kind === 'demand') === spec.factor > 1 ? 'success' : 'warning'
  return record(next, type, { percent, days: spec.days }, tone)
}

/** Spielbare Städte (in freigeschalteten Regionen) */
function playableCities(state: GameState, world: GameWorld): City[] {
  return world.cities.filter((c) => isCityUnlocked(c, state.regions.phase))
}

function setGrowth(state: GameState, world: GameWorld, changes: Record<number, number>): GameState {
  const { min, max } = S.growthLimits
  const growth = { ...state.events.growth }
  for (const [id, f] of Object.entries(changes)) {
    growth[Number(id)] = Math.min(max, Math.max(min, (growth[Number(id)] ?? 1) * f))
  }
  const next: GameState = { ...state, events: { ...state.events, growth } }
  return { ...next, network: recomputeNetwork(next.network, worldWithGrowth(world, growth)) }
}

function cityGrowth(state: GameState, world: GameWorld): Applied {
  const cities = playableCities(state, world).filter((c) => c.population >= S.cityGrowth.minPopulation)
  if (cities.length === 0) return null
  const [[a, b], rolled] = rolls(state, 2)
  let next = rolled
  const city = cities[Math.floor(a * cities.length)]!
  const percent = Math.round(between(b, S.cityGrowth.minPercent, S.cityGrowth.maxPercent))
  next = setGrowth(next, world, { [city.id]: 1 + percent / 100 })
  return record(next, 'cityGrowth', { city: city.name, percent }, 'success')
}

function ruralExodus(state: GameState, world: GameWorld): Applied {
  const small = playableCities(state, world).filter((c) => c.population < S.ruralExodus.maxPopulation)
  const areas = [...new Set(small.map((c) => c.state))].sort()
  if (areas.length === 0) return null
  const [[a, b], rolled] = rolls(state, 2)
  let next = rolled
  const area = areas[Math.floor(a * areas.length)]!
  const percent = Math.round(between(b, S.ruralExodus.minPercent, S.ruralExodus.maxPercent))
  const hit = small.filter((c) => c.state === area)
  next = setGrowth(next, world, Object.fromEntries(hit.map((c) => [c.id, 1 - percent / 100])))
  return record(next, 'ruralExodus', { area, percent, count: hit.length }, 'warning')
}

/** Länder, in denen man Kunden hat (Marktereignisse sollen den Spieler treffen); sonst das Heimatland. */
function customerCountries(state: GameState, world: GameWorld): string[] {
  const cities = citiesById(world)
  const countries = new Set<string>()
  for (const table of [state.mobile.customers, state.home.customers]) {
    for (const id of Object.keys(table)) {
      const city = cities.get(Number(id))
      if (city) countries.add(countryOf(city))
    }
  }
  return countries.size ? [...countries].sort() : [HOME_COUNTRY]
}

function basePrice(country: string): number {
  return COUNTRY_DATA[country]?.priceIndex ?? 1
}

function scalePrice(state: GameState, country: string, factor: number): GameState {
  const base = basePrice(country)
  const current = state.market.priceIndex[country] ?? base
  const value = Math.min(base * S.priceLimits.max, Math.max(base * S.priceLimits.min, current * factor))
  return {
    ...state,
    market: { ...state.market, priceIndex: { ...state.market.priceIndex, [country]: round2(value) } },
  }
}

const round2 = (x: number) => Math.round(x * 1000) / 1000

/** Konkurrenz senkt (-1) oder erhöht (+1) die Preise in einem Land, in dem man Kunden hat. */
function priceChange(state: GameState, world: GameWorld, direction: -1 | 1): Applied {
  const spec = direction < 0 ? S.priceWar : S.priceRise
  const [[a, b], rolled] = rolls(state, 2)
  let next = rolled
  const countries = customerCountries(state, world)
  const country = countries[Math.floor(a * countries.length)]!
  const percent = Math.round(between(b, spec.minPercent, spec.maxPercent))
  next = scalePrice(next, country, 1 + (direction * percent) / 100)
  return record(
    next,
    direction < 0 ? 'priceWar' : 'priceRise',
    { country, percent },
    direction < 0 ? 'warning' : 'success',
  )
}
