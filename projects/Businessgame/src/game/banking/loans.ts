/** Bankkredite: Kreditrahmen, Angebote, Auszahlung, Monatsraten und Sondertilgung. Reine Funktionen. */
import { daysInMonthOf } from '../calendar'
import { HOME_TECH } from '../data/home'
import { LOAN_TERMS, LOANS, type LoanTerm } from '../data/finance'
import { CABLE, MASTS, NODE, dataCenterLevel } from '../data/network'
import { book } from '../finance'
import { addMessage } from '../messages'
import type { NetworkState } from '../network/types'
import type { GameState } from '../state'
import type { Loan } from './types'

/** Monatsrate einer Annuität (aufgerundet auf volle Euro). */
export function annuity(principal: number, yearlyRate: number, months: number): number {
  if (months <= 0) return Math.ceil(principal)
  const r = yearlyRate / 12
  if (r === 0) return Math.ceil(principal / months)
  return Math.ceil((principal * r) / (1 - (1 + r) ** -months))
}

/** Firmenwert = Baukosten aller Anlagen des Netzes (ohne Forschungsrabatte, ohne Abschreibung). */
export function networkValue(net: NetworkState): number {
  let value = 0
  for (const m of net.masts) value += MASTS[m.generation].cost
  value += net.nodes.length * NODE.cost
  for (const dc of net.dataCenters) {
    for (let level = 1; level <= dc.level; level++) value += dataCenterLevel(level).cost
  }
  for (const c of net.cables) value += Math.max(CABLE.minKm, c.lengthKm) * CABLE.costPerKm
  for (const h of net.homes) value += h.households * h.degree * HOME_TECH[h.technology].costPerHousehold
  return Math.round(value)
}

export function totalDebt(state: GameState): number {
  return state.finance.loans.reduce((sum, l) => sum + l.balance, 0)
}

/** Durchschnittliche Tarifeinnahmen (Mobilfunk + Heiminternet) der letzten abgeschlossenen Monate. */
export function averageTariffIncome(state: GameState): number {
  const recent = state.reports.slice(-LOANS.incomeAverageOver)
  if (recent.length === 0) return 0
  const sum = recent.reduce(
    (s, r) => s + Math.max(0, r.ledger.mobileTariffs ?? 0) + Math.max(0, r.ledger.homeTariffs ?? 0),
    0,
  )
  return sum / recent.length
}

export interface CreditLine {
  companyValue: number
  averageIncome: number
  /** Kreditrahmen insgesamt */
  limit: number
  debt: number
  /** Noch verfügbar */
  available: number
}

export function creditLine(state: GameState): CreditLine {
  const companyValue = networkValue(state.network)
  const averageIncome = averageTariffIncome(state)
  const limit = Math.round(
    LOANS.baseLimit + LOANS.assetShare * companyValue + LOANS.incomeMonths * averageIncome,
  )
  const debt = totalDebt(state)
  return { companyValue, averageIncome, limit, debt, available: Math.max(0, limit - debt) }
}

export type LoanError = 'amount' | 'term' | 'limit' | 'tooMany' | 'notFound' | 'noMoney'

export interface LoanOffer {
  amount: number
  termMonths: LoanTerm
  rate: number
  payment: number
  /** Zinsen über die ganze Laufzeit (ohne Sondertilgung) */
  totalInterest: number
}

/** Angebot der Bank für Betrag und Laufzeit. Der Zins steigt mit der Auslastung des Kreditrahmens. */
export function loanOffer(
  state: GameState,
  amount: number,
  termMonths: number,
): { ok: true; offer: LoanOffer } | { ok: false; error: LoanError } {
  if (!(LOAN_TERMS as readonly number[]).includes(termMonths)) return { ok: false, error: 'term' }
  if (!Number.isFinite(amount) || amount < LOANS.minAmount) return { ok: false, error: 'amount' }
  if (state.finance.loans.length >= LOANS.maxLoans) return { ok: false, error: 'tooMany' }
  const line = creditLine(state)
  if (amount > line.available) return { ok: false, error: 'limit' }
  const term = termMonths as LoanTerm
  const utilization = line.limit > 0 ? Math.min(1, (line.debt + amount) / line.limit) : 1
  const raw =
    LOANS.baseRate[term] +
    LOANS.utilizationSurcharge * utilization +
    (state.monthsInRed > 0 ? LOANS.redSurcharge : 0)
  const rate = Math.round(raw * 1000) / 1000
  const payment = annuity(amount, rate, term)
  return {
    ok: true,
    offer: { amount, termMonths: term, rate, payment, totalInterest: payment * term - amount },
  }
}

export type LoanResult = { ok: true; state: GameState; id: number } | { ok: false; error: LoanError }

/** Kredit aufnehmen: Der Betrag wird sofort ausgezahlt (Kategorie „Kredite“). */
export function takeLoan(state: GameState, amount: number, termMonths: number): LoanResult {
  const q = loanOffer(state, amount, termMonths)
  if (!q.ok) return q
  const { offer } = q
  const id = state.finance.nextId
  const loan: Loan = {
    id,
    amount: offer.amount,
    balance: offer.amount,
    rate: offer.rate,
    termMonths: offer.termMonths,
    monthsLeft: offer.termMonths,
    payment: offer.payment,
    takenDay: state.day,
  }
  let next = book(state, 'loans', offer.amount)
  next = { ...next, finance: { ...next.finance, nextId: id + 1, loans: [...next.finance.loans, loan] } }
  next = addMessage(next, 'info', 'loanTaken', { amount: offer.amount, months: offer.termMonths })
  return { ok: true, state: next, id }
}

/** Sondertilgung: getilgter Betrag (höchstens die Restschuld) und Gebühr. */
export function repaymentQuote(loan: Loan, amount: number): { principal: number; fee: number } {
  const principal = Math.max(0, Math.min(Math.round(amount), loan.balance))
  return { principal, fee: Math.round(principal * LOANS.earlyRepaymentFee) }
}

/** Sondertilgung. Die Laufzeit bleibt, die Monatsrate sinkt. Ganz getilgt endet der Kredit. */
export function repayLoan(
  state: GameState,
  id: number,
  amount: number,
): { ok: true; state: GameState } | { ok: false; error: LoanError } {
  const loan = state.finance.loans.find((l) => l.id === id)
  if (!loan) return { ok: false, error: 'notFound' }
  const { principal, fee } = repaymentQuote(loan, amount)
  if (principal <= 0) return { ok: false, error: 'amount' }
  if (state.money < principal + fee) return { ok: false, error: 'noMoney' }
  let next = book(state, 'loans', -principal)
  next = book(next, 'interest', -fee)
  const balance = loan.balance - principal
  const loans =
    balance <= 0
      ? next.finance.loans.filter((l) => l.id !== id)
      : next.finance.loans.map((l) =>
          l.id === id ? { ...l, balance, payment: annuity(balance, l.rate, l.monthsLeft) } : l,
        )
  next = { ...next, finance: { ...next.finance, loans } }
  if (balance <= 0) next = addMessage(next, 'success', 'loanPaidOff', { amount: loan.amount })
  return { ok: true, state: next }
}

export interface LoanMonth {
  /** Zinsen des Monats (positiv) */
  interest: number
  /** Tilgung des Monats (positiv) */
  principal: number
  /** Kredite nach der Rate (abbezahlte entfernt) */
  loans: Loan[]
  paidOff: Loan[]
}

/**
 * Monatsraten aller Kredite für den abgelaufenen Monat (Aufruf am 1. des Folgemonats).
 * Im Monat der Auszahlung fallen Zinsen nur für die Tage ab Auszahlung an.
 */
export function loanMonth(state: GameState): LoanMonth {
  const daysInMonth = daysInMonthOf(state.day - 1)
  const monthStart = state.day - daysInMonth
  let interest = 0
  let principal = 0
  const loans: Loan[] = []
  const paidOff: Loan[] = []
  for (const loan of state.finance.loans) {
    const fullInterest = (loan.balance * loan.rate) / 12
    const share = loan.takenDay > monthStart ? Math.max(0, state.day - loan.takenDay) / daysInMonth : 1
    const i = Math.round(fullInterest * share)
    const p =
      loan.monthsLeft <= 1
        ? loan.balance
        : Math.min(loan.balance, Math.max(0, loan.payment - Math.round(fullInterest)))
    interest += i
    principal += p
    const next = { ...loan, balance: loan.balance - p, monthsLeft: loan.monthsLeft - 1 }
    if (next.balance <= 0) paidOff.push(loan)
    else loans.push(next)
  }
  return { interest, principal, loans, paidOff }
}
