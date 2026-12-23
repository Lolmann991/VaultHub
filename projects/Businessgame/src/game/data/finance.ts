/**
 * Werte für Kredite und Fördermittel (konzept/02-spielfunktionen.md, Abschnitt 6).
 * Alle Zahlen sind Startwerte fürs Balancing.
 */

/** Laufzeiten in Monaten mit Grundzins (pro Jahr). */
export const LOAN_TERMS = [12, 36, 60, 120] as const
export type LoanTerm = (typeof LOAN_TERMS)[number]

export const LOANS = {
  baseRate: { 12: 0.04, 36: 0.05, 60: 0.06, 120: 0.07 } as Record<LoanTerm, number>,
  /** Angebotene Kreditbeträge (die Finanz-App zeigt nur die, die in den Kreditrahmen passen) */
  amounts: [100_000, 250_000, 500_000, 1_000_000, 2_500_000, 5_000_000, 10_000_000, 25_000_000],
  minAmount: 50_000,
  /** Höchstens so viele laufende Kredite */
  maxLoans: 5,
  /**
   * Kreditrahmen = Sockel + Anteil am Firmenwert (Baukosten des Netzes)
   * + Monate × durchschnittliche Tarifeinnahmen der letzten Monate − Restschuld.
   */
  baseLimit: 500_000,
  assetShare: 0.5,
  incomeMonths: 12,
  incomeAverageOver: 3,
  /** Zinsaufschlag, wenn der Kreditrahmen nach dem Kredit voll ausgeschöpft ist (linear dazwischen) */
  utilizationSurcharge: 0.03,
  /** Zinsaufschlag, solange das Konto im Minus war (monthsInRed > 0) */
  redSurcharge: 0.02,
  /** Gebühr bei Sondertilgung (Anteil am getilgten Betrag) */
  earlyRepaymentFee: 0.01,
  /** Sondertilgung in diesen Schritten (die App bietet zusätzlich „Rest“) */
  repaymentSteps: [100_000, 500_000, 1_000_000],
} as const

export const SUBSIDY_PROGRAMS = ['broadband', 'mobile'] as const
export type SubsidyProgram = (typeof SUBSIDY_PROGRAMS)[number]

export interface SubsidyProgramSpec {
  /** Anteil der Baukosten, den das Programm übernimmt */
  share: number
  /** Höchstbetrag je Stadt */
  maxPerCity: number
  /** Fördertopf pro Kalenderjahr */
  yearlyBudget: number
}

export const SUBSIDIES = {
  programs: {
    /** Breitbandförderung: Ortsnetz neu bauen oder von DSL aufrüsten */
    broadband: { share: 0.5, maxPerCity: 750_000, yearlyBudget: 3_000_000 },
    /** Mobilfunkförderung: Funkmast für eine schlecht versorgte Stadt */
    mobile: { share: 0.5, maxPerCity: 60_000, yearlyBudget: 600_000 },
  } as Record<SubsidyProgram, SubsidyProgramSpec>,
  /** Ländlich = Städte bis zu dieser Einwohnerzahl */
  maxPopulation: 50_000,
  /** Mobilfunk gilt als unterversorgt unter dieser Abdeckung */
  mobileCoverageBelow: 0.5,
  /** Bearbeitungszeit eines Antrags in Tagen */
  decisionDays: 14,
  /** So lange gilt ein Bescheid; bis dahin muss der Bau beginnen */
  validDays: 180,
  /** Höchstens so viele offene Anträge/Bescheide je Programm */
  maxOpenPerProgram: 3,
  /** So viele abgeschlossene Anträge bleiben in der Liste */
  keepFinished: 30,
} as const
