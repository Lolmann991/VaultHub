/**
 * Zufällige Ereignisse (konzept/02-spielfunktionen.md, Abschnitt 9). Laufen über den seedbaren
 * Zufallsgenerator im Spielstand. Alle Werte sind Startwerte fürs Balancing.
 */

export const EVENT_TYPES = [
  'cityGrowth',
  'ruralExodus',
  'priceWar',
  'priceRise',
  'energyPrices',
  'streamingBoom',
  'recession',
  'subsidyProgram',
  'permitBacklog',
] as const
export type EventType = (typeof EVENT_TYPES)[number]

export type EventCategory = 'growth' | 'market' | 'politics'

export interface EventSpec {
  category: EventCategory
  /** Relative Häufigkeit */
  weight: number
  /** Als Schreiben auf Papier zustellen (sonst nur Nachricht) */
  paper?: boolean
}

export const EVENTS: Record<EventType, EventSpec> = {
  cityGrowth: { category: 'growth', weight: 5 },
  ruralExodus: { category: 'growth', weight: 2 },
  priceWar: { category: 'market', weight: 3 },
  priceRise: { category: 'market', weight: 2 },
  energyPrices: { category: 'market', weight: 2 },
  streamingBoom: { category: 'market', weight: 2 },
  recession: { category: 'market', weight: 1 },
  subsidyProgram: { category: 'politics', weight: 2, paper: true },
  permitBacklog: { category: 'politics', weight: 2, paper: true },
}

/** Zeitlich begrenzte Wirkungen von Ereignissen */
export type ModifierKind = 'maintenance' | 'demand' | 'buildTime'

export const EVENT_SETTINGS = {
  /** Vor diesem Spieltag gibt es keine Zufallsereignisse (Einstieg in Ruhe) */
  firstDay: 60,
  /** Mindestabstand zwischen zwei Zufallsereignissen in Tagen */
  minGapDays: 25,
  /** Wahrscheinlichkeit pro Tag nach dem Mindestabstand */
  dailyChance: 1 / 30,
  /** So viele vergangene Ereignisse bleiben im Spielstand */
  keepHistory: 30,

  cityGrowth: { minPopulation: 20_000, minPercent: 3, maxPercent: 8 },
  ruralExodus: { maxPopulation: 20_000, minPercent: 2, maxPercent: 4 },
  /** Grenzen für die Bevölkerungsänderung einer Stadt durch Ereignisse */
  growthLimits: { min: 0.8, max: 1.5 },
  priceWar: { minPercent: 6, maxPercent: 12 },
  priceRise: { minPercent: 4, maxPercent: 8 },
  /** Grenzen des Marktpreis-Index eines Landes relativ zum Grundwert */
  priceLimits: { min: 0.6, max: 1.4 },
  energyPrices: { factor: 1.2, days: 180 },
  streamingBoom: { factor: 1.12, days: 180 },
  recession: { factor: 0.85, days: 240, pricePercent: 5 },
  permitBacklog: { factor: 1.3, days: 120 },
  /** Sonderprogramm: zusätzlicher Fördertopf für das laufende Jahr */
  subsidyProgram: { broadband: 1_500_000, mobile: 300_000 },
} as const

/** Frequenzauktion für 5G: Pflicht, um 5G-Masten zu bauen (Entscheidung auf Papier). */
export const AUCTION = {
  /** Diese Mast-Generation braucht eine Frequenzlizenz */
  generation: '5G' as const,
  /** Die erste Auktion kommt, sobald 4G erforscht ist */
  afterResearch: 'mobile4g',
  /** Tage zwischen Ankündigung und Ergebnis */
  biddingDays: 30,
  /** Nach verlorener oder ausgelassener Auktion: nächste Runde */
  retryDays: 180,
  /** Gebotsstufen: Betrag und Chance auf den Zuschlag */
  bids: [
    { amount: 1_500_000, chance: 0.4 },
    { amount: 3_000_000, chance: 0.75 },
    { amount: 6_000_000, chance: 0.97 },
  ] as readonly { amount: number; chance: number }[],
} as const
