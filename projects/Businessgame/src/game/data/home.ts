/**
 * Heiminternet: Technologien, Ausbau, Tarife und Nachfrage (Startwerte fürs Balancing).
 * Siehe konzept/02-spielfunktionen.md, Abschnitt 4, und konzept/01-technik.md, Abschnitt 4.5.
 */

export type HomeTech = 'dsl' | 'vdsl' | 'cable' | 'fiber'
export const HOME_TECH_ORDER: readonly HomeTech[] = ['dsl', 'vdsl', 'cable', 'fiber']

export interface HomeTechSpec {
  /** Max. Geschwindigkeit in Mbit/s */
  speedMbit: number
  /** Wie zufrieden Kunden mit der Technik sind (0–1) */
  quality: number
  /** Ausbaukosten je angeschlossenem Haushalt */
  costPerHousehold: number
  /** Bauzeit: Grundzeit plus Haushalte pro Tag */
  baseDays: number
  householdsPerDay: number
  /** Monatliche Wartung je angeschlossenem Haushalt */
  maintenancePerHousehold: number
  /** Monatliche Leitungsmiete je Kunde (Kupfer gehört der Konkurrenz, eigene Netze sind billig im Betrieb) */
  lineCostPerCustomer: number
}

export const HOME_TECH: Record<HomeTech, HomeTechSpec> = {
  dsl: {
    speedMbit: 16,
    quality: 0.7,
    costPerHousehold: 3,
    baseDays: 14,
    householdsPerDay: 5_000,
    maintenancePerHousehold: 0.05,
    lineCostPerCustomer: 12,
  },
  vdsl: {
    speedMbit: 100,
    quality: 0.8,
    costPerHousehold: 25,
    baseDays: 30,
    householdsPerDay: 2_000,
    maintenancePerHousehold: 0.1,
    lineCostPerCustomer: 14,
  },
  cable: {
    speedMbit: 500,
    quality: 0.9,
    costPerHousehold: 100,
    baseDays: 45,
    householdsPerDay: 1_000,
    maintenancePerHousehold: 0.15,
    lineCostPerCustomer: 3,
  },
  fiber: {
    speedMbit: 1_000,
    quality: 1,
    costPerHousehold: 300,
    baseDays: 60,
    householdsPerDay: 600,
    maintenancePerHousehold: 0.2,
    lineCostPerCustomer: 1,
  },
}

/** Ausbaugrad: Anteil der Haushalte einer Stadt, die einen Anschluss bekommen */
export const HOME_DEGREES = [0.5, 0.75, 1] as const

export const HOME_TARIFF_OPTIONS = {
  speedsMbit: [2, 6, 16, 50, 100, 250, 500, 1_000] as const,
  termMonths: [1, 12, 24] as const,
  maxPrice: 200,
  maxSetupFee: 200,
  maxRouterFee: 20,
  maxComboDiscount: 30,
  maxNameLength: 24,
  maxActive: 8,
}

/** Marktpreis eines Heiminternet-Tarifs (alles inklusive, €/Monat) bei der passiven Konkurrenz */
export const HOME_MARKET_VALUE = {
  base: 20,
  /** € je Verdopplung der Geschwindigkeit (gemessen in Vielfachen von 16 Mbit/s) */
  perSpeedDoubling: 6,
  phone: 3,
  tv: 8,
} as const

export const HOME_DEMAND = {
  priceElasticity: 3,
  /** Höchster Anteil der angeschlossenen Haushalte, die Kunde werden können */
  maxAdoption: 0.5,
  competitorAttraction: 1,
  extraTariffWeight: 0.25,
  termAttraction: { 1: 1, 12: 0.93, 24: 0.85 } as Record<number, number>,
  termChurnFactor: { 1: 1, 12: 0.6, 24: 0.3 } as Record<number, number>,
  /** Einrichtungsgebühr wird für den Preisvergleich auf so viele Monate verteilt */
  setupAmortizeMonths: 24,
  dailyGrowth: 0.03,
  dailyChurn: 0.1,
  noServiceChurnFactor: 2,
  /** Personen je Haushalt (für den Kombi-Rabatt: Anteil Haushalte mit eigenem Mobilfunkkunden) */
  personsPerHousehold: 2,
} as const

export const START_HOME_TARIFF = {
  name: 'Basis DSL 16',
  price: 24.99,
  speedMbit: 16,
  phone: true,
  tv: false,
  termMonths: 24,
  setupFee: 49.99,
  routerFee: 4.99,
  comboDiscount: 5,
} as const
