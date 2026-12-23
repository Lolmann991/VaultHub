import type { LoanTerm, SubsidyProgram } from '../data/finance'

/** Bankkredit mit gleichbleibender Monatsrate (Annuität: Zinsen + Tilgung). */
export interface Loan {
  id: number
  /** Ausgezahlter Betrag */
  amount: number
  /** Restschuld */
  balance: number
  /** Zins pro Jahr (0,05 = 5 %) */
  rate: number
  termMonths: LoanTerm
  /** Noch offene Monatsraten */
  monthsLeft: number
  /** Monatsrate (Zinsen + Tilgung), nach Sondertilgung neu berechnet */
  payment: number
  /** Spieltag der Auszahlung */
  takenDay: number
}

export type GrantStatus = 'pending' | 'approved' | 'rejected' | 'used' | 'expired'
export type GrantRejection = 'budget' | 'notEligible'

/** Förderantrag für eine Stadt; wird nach der Bearbeitungszeit zum Bescheid. */
export interface SubsidyGrant {
  id: number
  program: SubsidyProgram
  cityId: number
  status: GrantStatus
  appliedDay: number
  /** Tag der Entscheidung (bei pending: geplant) */
  decisionDay: number
  /** Gültig bis (nur bewilligt) */
  expiresDay: number | null
  /** Ausgezahlte Förderung */
  paid: number
  rejection: GrantRejection | null
}

export interface FinanceState {
  nextId: number
  loans: Loan[]
  grants: SubsidyGrant[]
  /** Kalenderjahr der Fördertöpfe */
  subsidyYear: number
  /** Im laufenden Jahr ausgezahlte Förderung je Programm */
  subsidyUsed: Record<SubsidyProgram, number>
  /** Zusätzlicher Fördertopf im laufenden Jahr (Sonderprogramme aus Ereignissen) */
  subsidyBonus: Record<SubsidyProgram, number>
}

export function createFinanceState(year: number): FinanceState {
  return {
    nextId: 1,
    loans: [],
    grants: [],
    subsidyYear: year,
    subsidyUsed: { broadband: 0, mobile: 0 },
    subsidyBonus: { broadband: 0, mobile: 0 },
  }
}
