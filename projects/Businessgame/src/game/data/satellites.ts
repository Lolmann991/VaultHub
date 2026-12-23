/**
 * Satelliten-Internet (konzept/02-spielfunktionen.md, Abschnitt 8.1). Startwerte fürs Balancing.
 * Ein Satellit deckt einen großen Kreis ab, hat aber wenig Kapazität und kostet viel.
 */
import type { MastGeneration } from './network'

export type SatelliteModel = 'sat1' | 'sat2'
export const SATELLITE_MODELS: readonly SatelliteModel[] = ['sat1', 'sat2']

export interface SatelliteSpec {
  /** Radius der Ausleuchtzone auf der Erde in km */
  radiusKm: number
  /** Max. Kunden */
  capacity: number
  /** Bau und Raketenstart */
  cost: number
  /** Tage bis zum Start (Bau + Startvorbereitung) */
  buildDays: number
  /** Monatlicher Betrieb (Bodenstation, Bahnkorrekturen) */
  maintenance: number
  /** Geschwindigkeit für die Kunden wie diese Mast-Generation */
  generation: MastGeneration
}

export const SATELLITES: Record<SatelliteModel, SatelliteSpec> = {
  sat1: {
    radiusKm: 1_500,
    capacity: 20_000,
    cost: 6_000_000,
    buildDays: 60,
    maintenance: 50_000,
    generation: '3G',
  },
  sat2: {
    radiusKm: 2_200,
    capacity: 60_000,
    cost: 9_000_000,
    buildDays: 75,
    maintenance: 70_000,
    generation: '4G',
  },
}

export const SATELLITE_SETTINGS = {
  /** Einwohner, die ein Kundenplatz des Satelliten „versorgt“ (Haushalte teilen sich einen Anschluss) */
  peoplePerCustomer: 3,
  /** Stichprobenpunkte auf der Erdkugel für die Flächenabdeckung */
  surfaceSamples: 4_000,
} as const
