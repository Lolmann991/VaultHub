/**
 * Partnerfirmen (konzept/02-spielfunktionen.md, Abschnitt 8.2). Alle Namen sind fiktiv.
 * Monatsgebühren und Boni sind Startwerte fürs Balancing.
 */
import type { BuildKind } from './network'
import type { RegionPhase } from './regions'

export type PartnerEffect =
  /** Faktor auf die Baukosten einer Bauart (inkl. Ausbau/Aufrüstung) */
  | { kind: 'cost'; target: BuildKind; factor: number }
  /** Faktor auf die Bauzeit einer Bauart (inkl. Ausbau/Aufrüstung) */
  | { kind: 'time'; target: BuildKind; factor: number }
  /** Faktor auf alle Wartungs- und Stromkosten */
  | { kind: 'maintenance'; factor: number }
  /** Faktor auf die Kosten von Marketing-Kampagnen */
  | { kind: 'marketing'; factor: number }

export interface PartnerSpec {
  id: string
  /** Monatliche Gebühr in Euro */
  monthlyFee: number
  effects: readonly PartnerEffect[]
  /** Ab dieser Spielphase unter Vertrag zu nehmen */
  minPhase: RegionPhase
  /** Braucht erforschte Satelliten */
  needsSatellites?: boolean
}

export const PARTNERS: readonly PartnerSpec[] = [
  {
    id: 'tiefbauPro',
    monthlyFee: 15_000,
    effects: [
      { kind: 'cost', target: 'cable', factor: 0.8 },
      { kind: 'time', target: 'cable', factor: 0.85 },
    ],
    minPhase: 'niedersachsen',
  },
  {
    id: 'funkTech',
    monthlyFee: 12_000,
    effects: [{ kind: 'time', target: 'mast', factor: 0.7 }],
    minPhase: 'niedersachsen',
  },
  {
    id: 'dataCenterAg',
    monthlyFee: 20_000,
    effects: [
      { kind: 'cost', target: 'dataCenter', factor: 0.75 },
      { kind: 'time', target: 'dataCenter', factor: 0.7 },
    ],
    minPhase: 'niedersachsen',
  },
  {
    id: 'werbeWerk',
    monthlyFee: 10_000,
    effects: [{ kind: 'marketing', factor: 0.75 }],
    minPhase: 'niedersachsen',
  },
  {
    id: 'glasNetz',
    monthlyFee: 25_000,
    effects: [
      { kind: 'cost', target: 'home', factor: 0.85 },
      { kind: 'time', target: 'home', factor: 0.8 },
    ],
    minPhase: 'deutschland',
  },
  {
    id: 'netzService',
    monthlyFee: 30_000,
    effects: [{ kind: 'maintenance', factor: 0.9 }],
    minPhase: 'deutschland',
  },
  {
    id: 'orbitalLaunch',
    monthlyFee: 150_000,
    effects: [
      { kind: 'cost', target: 'satellite', factor: 0.8 },
      { kind: 'time', target: 'satellite', factor: 0.7 },
    ],
    minPhase: 'europa',
    needsSatellites: true,
  },
]

export const PARTNERS_BY_ID: Readonly<Record<string, PartnerSpec>> = Object.fromEntries(
  PARTNERS.map((p) => [p.id, p]),
)

export const PARTNER_SETTINGS = {
  /** Gleichzeitige Verträge je Spielphase */
  slots: { niedersachsen: 2, deutschland: 3, europa: 4, welt: 5 } as Record<RegionPhase, number>,
  /** Mindestlaufzeit in Monaten; wer früher kündigt, zahlt die restlichen Monatsgebühren als Ablöse */
  minMonths: 6,
} as const
