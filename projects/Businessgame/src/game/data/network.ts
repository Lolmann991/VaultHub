/**
 * Netz-Katalog: Kosten, Bauzeiten, Reichweiten, Kapazitäten. Alles Startwerte fürs Balancing.
 * Siehe konzept/02-spielfunktionen.md, Abschnitte 3 und 4.3.
 */

export type MastGeneration = '2G' | '3G' | '4G' | '5G'
/** Reihenfolge der Generationen (alt → neu) */
export const MAST_GENERATIONS: readonly MastGeneration[] = ['2G', '3G', '4G', '5G']

export interface MastSpec {
  generation: MastGeneration
  /** Funkradius in km */
  radiusKm: number
  /** Max. Kunden pro Mast */
  capacity: number
  cost: number
  buildDays: number
  /** Monatliche Wartung */
  maintenance: number
}

export const MASTS: Record<MastGeneration, MastSpec> = {
  '2G': {
    generation: '2G',
    radiusKm: 10,
    capacity: 1_500,
    cost: 35_000,
    buildDays: 10,
    maintenance: 500,
  },
  '3G': {
    generation: '3G',
    radiusKm: 7,
    capacity: 3_000,
    cost: 60_000,
    buildDays: 12,
    maintenance: 800,
  },
  '4G': {
    generation: '4G',
    radiusKm: 5,
    capacity: 6_000,
    cost: 110_000,
    buildDays: 14,
    maintenance: 1_200,
  },
  '5G': {
    generation: '5G',
    radiusKm: 2,
    capacity: 12_000,
    cost: 180_000,
    buildDays: 16,
    maintenance: 1_800,
  },
}

export const NODE = {
  cost: 50_000,
  buildDays: 7,
  maintenance: 300,
  /** Max. angeschlossene Masten und Ortsnetze pro Umleitknoten */
  maxLinks: 6,
} as const

export interface DataCenterLevel {
  /** Max. Kundenanschlüsse (Ports/Patchpanels) für Mobilfunk und Heiminternet zusammen */
  capacity: number
  /** Monatliche Kosten für Strom und Wartung */
  maintenance: number
  /** Kosten und Dauer des Ausbaus auf diese Stufe (Stufe 1 = Neubau) */
  cost: number
  buildDays: number
}

export const DATA_CENTER = {
  cost: 350_000,
  buildDays: 30,
  /** Stufe 1–5 (Index 0–4) */
  levels: [
    { capacity: 25_000, maintenance: 6_000, cost: 350_000, buildDays: 30 },
    { capacity: 60_000, maintenance: 10_000, cost: 300_000, buildDays: 20 },
    { capacity: 125_000, maintenance: 16_000, cost: 600_000, buildDays: 25 },
    { capacity: 250_000, maintenance: 26_000, cost: 1_200_000, buildDays: 30 },
    { capacity: 500_000, maintenance: 42_000, cost: 2_400_000, buildDays: 40 },
  ] as readonly DataCenterLevel[],
} as const

export const MAX_DATA_CENTER_LEVEL = DATA_CENTER.levels.length

export function dataCenterLevel(level: number): DataCenterLevel {
  return DATA_CENTER.levels[Math.min(Math.max(level, 1), MAX_DATA_CENTER_LEVEL) - 1]!
}

export const CABLE = {
  costPerKm: 1_500,
  /** Mindestlänge für Kosten und Bauzeit */
  minKm: 1,
  baseDays: 3,
  kmPerDay: 4,
  maintenancePerKm: 15,
} as const

/** Einwohner werden auf eine Kreisfläche um den Stadtmittelpunkt verteilt. */
export const CITY_AREA = {
  /** Radius in km = factor · √Einwohner, begrenzt auf [minKm, maxKm] */
  radiusFactor: 0.011,
  minKm: 1,
  maxKm: 15,
} as const

/** Bauarten, für die Partner und Ereignisse eigene Kosten- und Zeitfaktoren setzen können */
export const BUILD_KINDS = ['mast', 'node', 'dataCenter', 'home', 'cable', 'satellite'] as const
export type BuildKind = (typeof BUILD_KINDS)[number]
