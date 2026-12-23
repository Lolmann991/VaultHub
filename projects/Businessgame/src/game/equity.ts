/**
 * Investoren und Börse (konzept/02-spielfunktionen.md, Abschnitt 6): Firmenwert, Anteile, Finanzierungsrunden,
 * Börsengang, Aktienkurs, Kapitalerhöhung, Rückkauf und Dividenden. Reine Funktionen.
 * Geld aus Anteilsverkäufen und Dividenden zählt als Finanzierung (Kategorien equity und dividends).
 */
import { networkValue, totalDebt } from './banking/loans'
import { EQUITY, INVESTORS_BY_ID, type InvestorSpec } from './data/equity'
import { phaseIndex } from './data/regions'
import { SATELLITES } from './data/satellites'
import { book, ledgerTotals } from './finance'
import { addMessage } from './messages'
import { nextRandom } from './rng'
import type { GameState } from './state'

export interface Holding {
  investorId: string
  shares: number
  /** Spieltag des Einstiegs und gezahlter Betrag */
  day: number
  paid: number
}

export interface EquityState {
  totalShares: number
  /** Aktien des Spielers (Gründer) */
  ownShares: number
  /** Private Investoren (vor dem Börsengang) */
  holders: Holding[]
  listed: boolean
  ipoDay: number | null
  /** Börsenstimmung (Faktor auf den fairen Kurs) */
  sentiment: number
  /** Kurs je Monatsende (nur nach dem Börsengang) */
  priceHistory: { day: number; price: number }[]
  /** Tag der letzten Kapitalmaßnahme (Investor, Börsengang, Kapitalerhöhung) */
  lastRoundDay: number | null
  /** Summe aller gezahlten Dividenden */
  dividendsPaid: number
}

export function createEquityState(): EquityState {
  return {
    totalShares: EQUITY.startShares,
    ownShares: EQUITY.startShares,
    holders: [],
    listed: false,
    ipoDay: null,
    sentiment: 1,
    priceHistory: [],
    lastRoundDay: null,
    dividendsPaid: 0,
  }
}

export type EquityError =
  | 'unknown'
  | 'value'
  | 'cooldown'
  | 'taken'
  | 'control'
  | 'listed'
  | 'notListed'
  | 'phase'
  | 'stake'
  | 'noFloat'
  | 'noMoney'
export type EquityResult = { ok: true; state: GameState } | { ok: false; error: EquityError }

export interface CompanyValue {
  /** Baukosten aller Anlagen inkl. Satelliten und fertigem Auslandsausbau */
  assets: number
  /** Ø Betriebsergebnis der letzten Monate */
  profit: number
  cash: number
  debt: number
  value: number
}

/** Firmenwert: Anlagen, Ertragskraft, Kasse, Schulden. */
export function companyValue(state: GameState): CompanyValue {
  const net = state.network
  const assets =
    networkValue(net) +
    net.satellites.reduce((s, x) => s + SATELLITES[x.model].cost, 0) +
    net.abroad.reduce((s, c) => s + c.totalCost * c.progress, 0)
  const recent = state.reports.slice(-EQUITY.profitAverageOver)
  const profit = recent.length ? recent.reduce((s, r) => s + (r.income - r.expenses), 0) / recent.length : 0
  const debt = totalDebt(state)
  const value = Math.max(
    0,
    assets * EQUITY.assetFactor + Math.max(0, profit) * EQUITY.profitMonths + state.money - debt,
  )
  return {
    assets: Math.round(assets),
    profit: Math.round(profit),
    cash: state.money,
    debt,
    value: Math.round(value),
  }
}

/** Fairer Preis je Aktie (ohne Börsenstimmung) */
export function fairPrice(state: GameState): number {
  return companyValue(state).value / state.equity.totalShares
}

/** Aktueller Kurs: an der Börse mit Stimmung, sonst der faire Preis */
export function sharePrice(state: GameState): number {
  const f = fairPrice(state)
  return state.equity.listed ? f * state.equity.sentiment : f
}

export function ownShare(e: EquityState): number {
  return e.ownShares / e.totalShares
}

/** Aktien im Streubesitz (Börse) */
export function floatShares(e: EquityState): number {
  return e.totalShares - e.ownShares - e.holders.reduce((s, h) => s + h.shares, 0)
}

/** Neue Aktien, damit der Käufer danach `stake` des Unternehmens hält */
function newSharesFor(total: number, stake: number): number {
  return Math.round((stake * total) / (1 - stake))
}

function cooldownLeft(state: GameState): number {
  const last = state.equity.lastRoundDay
  return last === null ? 0 : Math.max(0, last + EQUITY.roundCooldownDays - state.day)
}

export interface IssueQuote {
  shares: number
  price: number
  /** Bruttoerlös, Gebühr, Nettoerlös */
  gross: number
  fee: number
  net: number
  /** Eigener Anteil danach */
  ownShareAfter: number
}

function issue(state: GameState, stake: number, price: number, feeRate: number): IssueQuote {
  const e = state.equity
  const shares = newSharesFor(e.totalShares, stake)
  const gross = Math.round(shares * price)
  const fee = Math.round(gross * feeRate)
  return {
    shares,
    price,
    gross,
    fee,
    net: gross - fee,
    ownShareAfter: e.ownShares / (e.totalShares + shares),
  }
}

/** Angebot eines Investors (vor dem Börsengang) */
export function investorQuote(
  state: GameState,
  id: string,
): { ok: true; quote: IssueQuote; spec: InvestorSpec } | { ok: false; error: EquityError } {
  const spec = INVESTORS_BY_ID[id]
  if (!spec) return { ok: false, error: 'unknown' }
  const e = state.equity
  if (e.listed) return { ok: false, error: 'listed' }
  if (e.holders.some((h) => h.investorId === id)) return { ok: false, error: 'taken' }
  const value = companyValue(state).value
  if (value < Math.max(EQUITY.investorMinValue, spec.minValue)) return { ok: false, error: 'value' }
  const quote = issue(state, spec.stake, (value / e.totalShares) * spec.discount, 0)
  if (quote.ownShareAfter < EQUITY.minOwnShare - 1e-9) return { ok: false, error: 'control' }
  if (cooldownLeft(state) > 0) return { ok: false, error: 'cooldown' }
  return { ok: true, quote, spec }
}

/** Beteiligungsvertrag unterschreiben: neue Aktien an den Investor, Geld auf das Konto. */
export function acceptInvestor(state: GameState, id: string): EquityResult {
  const q = investorQuote(state, id)
  if (!q.ok) return q
  const e = state.equity
  let next = book(state, 'equity', q.quote.net)
  next = {
    ...next,
    equity: {
      ...e,
      totalShares: e.totalShares + q.quote.shares,
      holders: [...e.holders, { investorId: id, shares: q.quote.shares, day: state.day, paid: q.quote.net }],
      lastRoundDay: state.day,
    },
  }
  return {
    ok: true,
    state: addMessage(next, 'success', 'investorJoined', {
      investor: id,
      amount: q.quote.net,
      percent: Math.round(q.spec.stake * 100),
    }),
  }
}

/** Angebot der Banken für den Börsengang */
export function ipoQuote(
  state: GameState,
  stake: number,
): { ok: true; quote: IssueQuote } | { ok: false; error: EquityError } {
  const e = state.equity
  if (e.listed) return { ok: false, error: 'listed' }
  if (!(EQUITY.ipoStakes as readonly number[]).includes(stake)) return { ok: false, error: 'stake' }
  if (phaseIndex(state.regions.phase) < phaseIndex(EQUITY.ipoMinPhase)) return { ok: false, error: 'phase' }
  if (companyValue(state).value < EQUITY.ipoMinValue) return { ok: false, error: 'value' }
  const quote = issue(state, stake, fairPrice(state) * EQUITY.ipoDiscount, EQUITY.ipoFee)
  if (quote.ownShareAfter < EQUITY.minOwnShare - 1e-9) return { ok: false, error: 'control' }
  if (cooldownLeft(state) > 0) return { ok: false, error: 'cooldown' }
  return { ok: true, quote }
}

/** Börsengang: neue Aktien an die Börse, ab jetzt gibt es einen Kurs. */
export function goPublic(state: GameState, stake: number): EquityResult {
  const q = ipoQuote(state, stake)
  if (!q.ok) return q
  const e = state.equity
  let next = book(state, 'equity', q.quote.net)
  next = {
    ...next,
    equity: {
      ...e,
      totalShares: e.totalShares + q.quote.shares,
      listed: true,
      ipoDay: state.day,
      sentiment: 1,
      priceHistory: [{ day: state.day, price: q.quote.price }],
      lastRoundDay: state.day,
    },
  }
  return { ok: true, state: addMessage(next, 'success', 'ipoDone', { amount: q.quote.net }) }
}

/** Kapitalerhöhung an der Börse */
export function increaseQuote(
  state: GameState,
  stake: number,
): { ok: true; quote: IssueQuote } | { ok: false; error: EquityError } {
  if (!state.equity.listed) return { ok: false, error: 'notListed' }
  if (!(EQUITY.increaseStakes as readonly number[]).includes(stake)) return { ok: false, error: 'stake' }
  const quote = issue(state, stake, sharePrice(state) * EQUITY.increaseDiscount, EQUITY.increaseFee)
  if (quote.ownShareAfter < EQUITY.minOwnShare - 1e-9) return { ok: false, error: 'control' }
  if (quote.gross <= 0) return { ok: false, error: 'value' }
  if (cooldownLeft(state) > 0) return { ok: false, error: 'cooldown' }
  return { ok: true, quote }
}

export function capitalIncrease(state: GameState, stake: number): EquityResult {
  const q = increaseQuote(state, stake)
  if (!q.ok) return q
  const e = state.equity
  const next = book(state, 'equity', q.quote.net)
  return {
    ok: true,
    state: addMessage(
      { ...next, equity: { ...e, totalShares: e.totalShares + q.quote.shares, lastRoundDay: state.day } },
      'success',
      'capitalIncrease',
      { amount: q.quote.net },
    ),
  }
}

export interface BuybackQuote {
  shares: number
  price: number
  cost: number
  ownShareAfter: number
}

/** Aktienrückkauf aus dem Streubesitz (die Aktien werden eingezogen) */
export function buybackQuote(
  state: GameState,
  stake: number,
): { ok: true; quote: BuybackQuote } | { ok: false; error: EquityError } {
  const e = state.equity
  if (!e.listed) return { ok: false, error: 'notListed' }
  if (!(EQUITY.buybackStakes as readonly number[]).includes(stake)) return { ok: false, error: 'stake' }
  const shares = Math.min(floatShares(e), Math.round(e.totalShares * stake))
  if (shares <= 0) return { ok: false, error: 'noFloat' }
  const price = sharePrice(state) * EQUITY.buybackPremium
  const cost = Math.round(shares * price)
  if (state.money < cost) return { ok: false, error: 'noMoney' }
  return { ok: true, quote: { shares, price, cost, ownShareAfter: e.ownShares / (e.totalShares - shares) } }
}

export function buyback(state: GameState, stake: number): EquityResult {
  const q = buybackQuote(state, stake)
  if (!q.ok) return q
  const next = book(state, 'equity', -q.quote.cost)
  return {
    ok: true,
    state: addMessage(
      { ...next, equity: { ...next.equity, totalShares: next.equity.totalShares - q.quote.shares } },
      'info',
      'buyback',
      { amount: q.quote.cost },
    ),
  }
}

/**
 * Monatsabschluss (nach den regelmäßigen Posten, vor dem Bericht): Dividende an fremde Anteilseigner,
 * Börsenstimmung und Kurs fortschreiben.
 */
export function closeEquityMonth(state: GameState): GameState {
  const e = state.equity
  const outside = 1 - ownShare(e)
  const operating = ledgerTotals(state.ledger).operating
  let next = state
  const dividend = outside > 0 ? Math.round(Math.max(0, operating) * outside * EQUITY.payoutRatio) : 0
  if (dividend > 0) next = book(next, 'dividends', -dividend)
  let sentiment = e.sentiment
  let rng = next.rng
  let priceHistory = e.priceHistory
  if (e.listed) {
    const s = EQUITY.sentiment
    const [r, after] = nextRandom(rng)
    rng = after
    const last = state.reports.at(-1)
    const prevOperating = last ? last.income - last.expenses : operating
    const trend = Math.max(
      -1,
      Math.min(1, (operating - prevOperating) / Math.max(1, Math.abs(prevOperating))),
    )
    sentiment +=
      s.meanReversion * (1 - sentiment) + s.volatility * (2 * r - 1) + s.volatility * s.profitWeight * trend
    sentiment = Math.min(s.max, Math.max(s.min, sentiment))
    const withSentiment = { ...next, equity: { ...e, sentiment } }
    priceHistory = [...priceHistory, { day: state.day, price: sharePrice(withSentiment) }].slice(
      -EQUITY.historyMonths,
    )
  }
  return {
    ...next,
    rng,
    equity: { ...e, sentiment, priceHistory, dividendsPaid: e.dividendsPaid + dividend },
  }
}
