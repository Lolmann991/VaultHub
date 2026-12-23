/**
 * Zufriedenheit, Kündigungen und Image (Startwerte fürs Balancing).
 * Siehe konzept/02-spielfunktionen.md, Abschnitt 5, und konzept/01-technik.md, Abschnitt 4.4.
 */

export const SATISFACTION = {
  /** Gewichte der Teilnoten (Summe 1) */
  weights: { price: 0.45, network: 0.4, image: 0.15 },
  /** Preisnote: 1 bis zu diesem Verhältnis Preis/Marktpreis … */
  priceFullUpTo: 0.7,
  /** … danach Abzug pro 100 % über diesem Verhältnis */
  pricePenalty: 0.8,
  /** Ab diesem Datenvolumen zählt der Tarif als „voll datenhungrig“ (GB) */
  fullDataNeedGb: 50,
  /** Auslastung, ab der das Netz spürbar langsamer wird … */
  congestionStart: 0.95,
  /** … und bei der es unbenutzbar ist */
  congestionMax: 1.25,
  /** So weit über die Kapazität nehmen Masten und Rechenzentren noch Kunden an (dann wird es eng) */
  overbooking: 1.05,
  /** Unter dieser Teilnote gilt ein Faktor als Problem (Anzeige „Gründe“) */
  problemBelow: { price: 0.7, speed: 0.7, congestion: 0.85, image: 0.4 },
  /** Farbstufen auf dem Globus */
  good: 0.75,
  ok: 0.5,
} as const

export const CHURN = {
  /** Grundkündigungen pro Tag, auch bei voller Zufriedenheit (Umzug, Sonstiges) */
  baseDaily: 0.0003,
  /** Zusätzliche Kündigungen pro Tag × (1 − Zufriedenheit)² */
  unhappyDaily: 0.012,
} as const

export const IMAGE = {
  start: 0.5,
  /** Monatlicher Anteil, um den sich das Image der durchschnittlichen Zufriedenheit annähert (Mundpropaganda) */
  monthlyDrift: 0.2,
  /** Neukunden-Faktor = min + span × Image (Image 0,5 → 1) */
  demandMin: 0.75,
  demandSpan: 0.5,
} as const
