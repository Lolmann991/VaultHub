/** Buchhaltung: Kategorien, Buchungen, Summen. Reine Funktionen. */
import type { GameState } from './state'

/** Alle Buchungskategorien. Positive Beträge = Einnahmen, negative = Ausgaben. */
export const LEDGER_CATEGORIES = [
  'mobileTariffs',
  'homeTariffs',
  'subsidies',
  'construction',
  'maintenance',
  'lineRental',
  'customerService',
  'administration',
  'marketing',
  'partners',
  'licenses',
  'abroad',
  'automation',
  'research',
  'interest',
  'dividends',
  'equity',
  'loans',
] as const
export type LedgerCategory = (typeof LEDGER_CATEGORIES)[number]

/** Summen je Kategorie für einen Zeitraum (vorzeichenbehaftet). */
export type Ledger = Partial<Record<LedgerCategory, number>>

/** Finanzierung (Kredite, Anteilsverkäufe/Rückkäufe, Dividenden) zählt nicht als Einnahme oder Ausgabe. */
export const FINANCING_CATEGORIES: readonly LedgerCategory[] = ['loans', 'equity', 'dividends']

export interface LedgerTotals {
  /** Einnahmen ohne Finanzierung */
  income: number
  /** Ausgaben ohne Finanzierung, als positive Zahl */
  expenses: number
  /** Betriebsergebnis = Einnahmen − Ausgaben */
  operating: number
  /** Kreditauszahlung − Tilgung */
  financing: number
  /** Veränderung des Kontostands = Betriebsergebnis + Finanzierung */
  net: number
}

export function ledgerTotals(ledger: Ledger): LedgerTotals {
  let income = 0
  let expenses = 0
  let financing = 0
  for (const [category, value] of Object.entries(ledger) as [LedgerCategory, number][]) {
    if (FINANCING_CATEGORIES.includes(category)) financing += value
    else if (value > 0) income += value
    else expenses -= value
  }
  return { income, expenses, operating: income - expenses, financing, net: income - expenses + financing }
}

/** Bucht einen Betrag (positiv = Einnahme, negativ = Ausgabe) auf Konto und laufenden Monat. */
export function book(state: GameState, category: LedgerCategory, amount: number): GameState {
  if (amount === 0) return state
  return {
    ...state,
    money: state.money + amount,
    ledger: { ...state.ledger, [category]: (state.ledger[category] ?? 0) + amount },
  }
}

export function canAfford(state: GameState, cost: number): boolean {
  return state.money >= cost
}

/**
 * Bezahlt eine Ausgabe, wenn genug Geld da ist. Gibt `null` zurück, wenn nicht.
 * Ins Minus kaufen geht nicht – dafür gibt es Kredite (`src/game/banking/loans.ts`).
 */
export function spend(state: GameState, category: LedgerCategory, cost: number): GameState | null {
  if (cost < 0) throw new Error('Kosten müssen positiv sein')
  if (!canAfford(state, cost)) return null
  return book(state, category, -cost)
}
