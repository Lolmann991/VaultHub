import type { RegionPhase } from './regions'

/**
 * Automatischer Ausbau im Ausland und Upgrade-Automatik (konzept/02-spielfunktionen.md, Abschnitt 8.3).
 * Alles Startwerte fürs Balancing.
 */

export const ABROAD = {
  /** Ab dieser Region (zusammen mit der Forschung) gibt es den Auslandsausbau; Deutschland baut man immer selbst */
  unlockPhase: 'europa' as RegionPhase,
  /** Mobilfunk-Abdeckung einer fertig ausgebauten Stadt */
  mobileCoverage: 0.95,
  /**
   * Ausbaugrad des Heiminternets einer fertig ausgebauten Stadt. Liegt über der Siegschwelle (90 % versorgt),
   * damit fertige Länder sicher zählen.
   */
  homeDegree: 0.95,
  /**
   * Kostenrechnung wie beim eigenen Bau: Masten für diesen Anteil der Einwohner (erwartete Kunden) …
   */
  plannedMobileShare: 0.3,
  /** … Ortsnetze je Haushalt nach Technik, Rechenzentrum je erwartetem Kunden … */
  dataCenterPerCustomer: 8,
  plannedHomeShare: 0.25,
  /** … und darauf ein Aufschlag für den Generalunternehmer */
  premium: 1.2,
  /** Lohnkosten folgen der Kaufkraft: Faktor = 1 − w + w × Preisindex */
  priceWeight: 0.6,
  /** Dauer: Grundmonate plus Monate je 10 Mio. Einwohner, begrenzt */
  baseMonths: 4,
  monthsPerTenMillion: 2.5,
  maxMonths: 36,
  /** Betrieb nach dem Ausbau: Anteil der Baukosten pro Monat (für den fertigen Anteil, schon während des Baus) */
  operatingShare: 0.004,
  /** Kundenkapazität der Fremdnetze je abgedecktem Einwohner bzw. Haushalt (so bemessen, dass sie nicht bremst) */
  mobileCapacityPerPerson: 0.6,
  homeCapacityPerHousehold: 0.5,
  /** Höchstens so viele Länder gleichzeitig im Ausbau (bei 6 dauerte die ganze Welt rund 16 Jahre, bei 10 rund 9) */
  maxParallel: 10,
  /** Ab so viel eigener Versorgung im Land gibt es keinen Auftrag mehr (lohnt nicht) */
  maxOwnSupply: 0.9,
} as const

export const AUTO_UPGRADE = {
  /** Wählbare Monatsbudgets für Upgrades (0 = aus) */
  budgets: [0, 100_000, 250_000, 500_000, 1_000_000, 2_500_000],
  /** Feste Monatsgebühr, solange die Automatik eingeschaltet ist */
  monthlyFee: 15_000,
  /** So viel Geld bleibt immer auf dem Konto */
  reserve: 100_000,
  /** Höchstens so viele neue Aufträge pro Tag (verteilt die Arbeit) */
  maxPerDay: 8,
} as const
