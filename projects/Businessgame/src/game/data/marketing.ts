/**
 * Marketing-Kampagnen (konzept/02-spielfunktionen.md, Abschnitt 5.4). Startwerte fürs Balancing.
 * Kosten skalieren mit den Einwohnern des Gebiets.
 */

export const CAMPAIGN_TYPES = ['online', 'poster', 'radio', 'tv'] as const
export type CampaignType = (typeof CAMPAIGN_TYPES)[number]

export interface CampaignSpec {
  /** Euro pro Woche und Million Einwohner im Gebiet */
  costPerMillionWeek: number
  /** Mindestkosten pro Woche */
  minWeekly: number
  /** Zusätzliche Nachfrage (Neukunden-Ziel) in den Städten des Gebiets, solange die Kampagne läuft */
  demandBoost: number
  /** Image-Gewinn pro Woche (bei Image 0; wird zum Maximum hin kleiner) */
  imagePerWeek: number
}

export const CAMPAIGNS: Record<CampaignType, CampaignSpec> = {
  online: { costPerMillionWeek: 3_000, minWeekly: 2_000, demandBoost: 0.08, imagePerWeek: 0.01 },
  poster: { costPerMillionWeek: 6_000, minWeekly: 4_000, demandBoost: 0.12, imagePerWeek: 0.02 },
  radio: { costPerMillionWeek: 9_000, minWeekly: 6_000, demandBoost: 0.1, imagePerWeek: 0.035 },
  tv: { costPerMillionWeek: 18_000, minWeekly: 15_000, demandBoost: 0.15, imagePerWeek: 0.06 },
}

export const MARKETING = {
  /** Wählbare Laufzeiten in Wochen */
  durations: [2, 4, 8, 12] as readonly number[],
  /** Gleichzeitig laufende Kampagnen */
  maxActive: 3,
  /** Höchster Nachfrage-Bonus je Stadt aus allen Kampagnen zusammen */
  maxBoost: 0.35,
  /** Beendete Kampagnen, die in der Liste bleiben */
  keepFinished: 10,
} as const
