/**
 * Tarif-Werte und Nachfragemodell (Startwerte fürs Balancing).
 * Siehe konzept/02-spielfunktionen.md, Abschnitt 3.3, und konzept/01-technik.md, Abschnitt 4.3.
 */
import type { MastGeneration } from './network'

/** Auswahlmöglichkeiten im Tarif-Editor */
export const TARIFF_OPTIONS = {
  dataGb: [0, 0.5, 1, 3, 5, 10, 20, 50, 'unlimited'] as const,
  minutes: [0, 100, 300, 600, 'flat'] as const,
  sms: [0, 100, 'flat'] as const,
  generations: ['2G', '3G', '4G', '5G'] as const satisfies readonly MastGeneration[],
  termMonths: [1, 12, 24] as const,
  maxPrice: 200,
  maxNameLength: 24,
  /** Höchstzahl gleichzeitig angebotener Tarife */
  maxActive: 8,
}

/**
 * Marktwert eines Tarifs in €/Monat: was ein vergleichbarer Tarif bei der (passiven) Konkurrenz kostet.
 * Werte wachsen logarithmisch (die ersten Gigabyte sind mehr wert als die hundertsten).
 */
export const MARKET_VALUE = {
  base: 4,
  minutesPerLog2: 2,
  minutesFlat: 6,
  smsPerLog2: 0.5,
  smsFlat: 1.5,
  dataPerLog2: 6,
  /** „Unbegrenzt“ wird wie so viele GB bewertet */
  unlimitedAsGb: 200,
  /** Wie viel Datenvolumen bei der jeweiligen Netzgeneration nützt */
  dataSpeedFactor: { '2G': 0.1, '3G': 0.4, '4G': 1, '5G': 1.25 } as Record<MastGeneration, number>,
} as const

export const DEMAND = {
  /** Wie stark Kunden auf Preis über/unter Marktwert reagieren */
  priceElasticity: 3,
  /** Höchster Anteil der erreichbaren Einwohner, die überhaupt Kunde werden können */
  maxAdoption: 0.6,
  /** Attraktivität des Konkurrenzangebots (Tarif zum Marktwert = 1) */
  competitorAttraction: 1,
  /** Zusätzliche Tarife erhöhen die Gesamtnachfrage nur leicht (Auswahl), nicht voll */
  extraTariffWeight: 0.25,
  /** Prepaid spricht mehr Menschen an … */
  prepaidAttraction: 1.2,
  /** … bringt aber weniger ein (nicht jeden Monat aufgeladen) */
  prepaidRevenueFactor: 0.75,
  /** Längere Laufzeit schreckt ab, bindet aber Kunden */
  termAttraction: { 1: 1, 12: 0.93, 24: 0.85 } as Record<number, number>,
  termChurnFactor: { 1: 1, 12: 0.6, 24: 0.3 } as Record<number, number>,
  /** Anteil der Lücke zum Ziel, der pro Tag als Neukunden dazukommt */
  dailyGrowth: 0.04,
  /** Anteil der Überzahl, der pro Tag kündigt (vor Laufzeit-Faktor) */
  dailyChurn: 0.1,
  /** Ohne Netz vor Ort kündigen Kunden schneller – unabhängig von der Laufzeit (Sonderkündigung) */
  noServiceChurnFactor: 2,
} as const

/** Starttarif in jedem neuen Spiel */
export const START_TARIFF = {
  name: 'Basis Mobil',
  kind: 'contract',
  price: 9.99,
  dataGb: 1,
  minutes: 300,
  sms: 100,
  maxGeneration: '2G',
  termMonths: 24,
} as const
