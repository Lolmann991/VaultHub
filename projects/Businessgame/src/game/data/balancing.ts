/**
 * Balancing-Werte. Alle Zahlen sind Startwerte und werden beim Testen angepasst.
 * Spielregeln lesen Zahlen nur von hier, nie fest im Code.
 */
export const BALANCING = {
  /** Startjahr des Spiels (1. Januar). */
  startYear: 2027,
  /** Startkapital in Euro. */
  startMoney: 1_000_000,
  /** Fixe Verwaltungskosten (Büro, Personal) pro Monat in Euro. */
  monthlyAdministrationCost: 5_000,
  /**
   * Kundenservice und Abrechnung je Mobilfunkkunde und Monat (in Deutschland; im Ausland nach Kaufkraft).
   * Heiminternet zahlt stattdessen Leitungsmiete.
   */
  mobileServicePerCustomer: 2,
  /**
   * Kundenrechnung: So viele Städte je Sparte rechnen täglich. Bei mehr Städten (Europa, Welt) kommt jede Stadt
   * rollierend nur alle paar Tage dran, dann für diese Tage auf einmal (`rotationEvery()`). Hält späte Spieltage schnell.
   */
  customerCitiesPerDay: 3000,
  /** Echte Millisekunden pro Spieltag bei Tempo 1×. */
  msPerDayAtSpeed1: 1000,
  /** So viele Monatsabschlüsse in Folge im Minus führen zur Insolvenz. */
  bankruptcyMonthsInRed: 3,
  /** So viele Nachrichten werden höchstens aufbewahrt. */
  maxMessages: 100,
} as const

/** Erlaubte Tempostufen. 0 = Pause. */
export const SPEEDS = [0, 1, 2, 4, 8] as const
export type Speed = (typeof SPEEDS)[number]
