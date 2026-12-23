import { describe, expect, it } from 'vitest'
import {
  annuity,
  creditLine,
  loanMonth,
  loanOffer,
  networkValue,
  repayLoan,
  takeLoan,
} from '../banking/loans'
import {
  advanceSubsidies,
  applyForGrant,
  claimHomeSubsidy,
  claimMastSubsidy,
  grantEligibility,
  remainingBudget,
} from '../banking/subsidies'
import { LOANS, SUBSIDIES } from '../data/finance'
import { DATA_CENTER, MASTS, NODE } from '../data/network'
import type { City } from '../geo'
import { buildDataCenter, buildMast, buildNode } from '../network/build'
import { buildHome } from '../network/homeBuild'
import { recomputeNetwork } from '../network/topology'
import { createInitialState, type GameState } from '../state'
import { advanceDays } from '../tick'
import type { GameWorld } from '../world'

const village: City = { id: 1, name: 'Dorfstadt', state: 'DE-NI', lat: 52.5, lon: 9.5, population: 20_000 }
const bigCity: City = { id: 2, name: 'Großstadt', state: 'DE-NI', lat: 52.4, lon: 9.7, population: 500_000 }
const outside: City = { id: 3, name: 'Woanders', state: 'DE-NW', lat: 51.5, lon: 7.5, population: 20_000 }
const world: GameWorld = { cities: [village, bigCity, outside] }

function ok<T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> {
  if (!r.ok) throw new Error(JSON.stringify(r))
  return r as Extract<T, { ok: true }>
}

const sumLedger = (s: GameState, key: 'loans' | 'interest' | 'subsidies') =>
  s.reports.reduce((sum, r) => sum + (r.ledger[key] ?? 0), 0) + (s.ledger[key] ?? 0)

describe('Kredite', () => {
  it('Annuität und Kreditrahmen', () => {
    expect(annuity(120_000, 0.06, 12)).toBe(10_328)
    expect(annuity(120_000, 0, 12)).toBe(10_000)
    const s = createInitialState(1)
    expect(creditLine(s)).toMatchObject({ limit: LOANS.baseLimit, debt: 0, available: LOANS.baseLimit })
    const built = ok(
      buildNode(ok(buildDataCenter(s, { lat: 52, lon: 9 })).state, { lat: 52, lon: 9.1 }),
    ).state
    expect(networkValue(built.network)).toBe(DATA_CENTER.cost + NODE.cost)
    expect(creditLine(built).limit).toBe(LOANS.baseLimit + LOANS.assetShare * (DATA_CENTER.cost + NODE.cost))
  })

  it('Angebot prüft Betrag, Laufzeit, Rahmen und Anzahl; Zins steigt mit Auslastung', () => {
    const s = createInitialState(1)
    expect(loanOffer(s, 10_000, 12)).toEqual({ ok: false, error: 'amount' })
    expect(loanOffer(s, 100_000, 7)).toEqual({ ok: false, error: 'term' })
    expect(loanOffer(s, 600_000, 12)).toEqual({ ok: false, error: 'limit' })
    const small = ok(loanOffer(s, 100_000, 60)).offer
    const big = ok(loanOffer(s, 500_000, 60)).offer
    expect(small.rate).toBe(0.066) // 6 % + 3 % · 20 %
    expect(big.rate).toBe(0.09) // voll ausgeschöpft
    expect(big.totalInterest).toBe(big.payment * 60 - 500_000)
    let t = s
    for (let i = 0; i < LOANS.maxLoans; i++) t = ok(takeLoan(t, 50_000, 12)).state
    expect(loanOffer(t, 50_000, 12)).toEqual({ ok: false, error: 'tooMany' })
  })

  it('Auszahlung, Monatsraten über die Laufzeit, Restschuld im Bericht', () => {
    const s0 = createInitialState(1)
    const r = ok(takeLoan(s0, 120_000, 12))
    expect(r.state.money).toBe(s0.money + 120_000)
    expect(r.state.ledger.loans).toBe(120_000)
    const loan = r.state.finance.loans[0]!
    expect(loan).toMatchObject({ balance: 120_000, monthsLeft: 12, rate: 0.047 })

    const afterMonth = advanceDays(r.state, 31, world)
    const jan = afterMonth.reports[0]!
    expect(jan.ledger.interest).toBe(-Math.round((120_000 * 0.047) / 12))
    expect(jan.ledger.loans).toBe(120_000 - (loan.payment - Math.round((120_000 * 0.047) / 12)))
    expect(jan.debt).toBe(afterMonth.finance.loans[0]!.balance)

    const end = advanceDays(r.state, 365, world)
    expect(end.finance.loans).toEqual([])
    expect(sumLedger(end, 'loans')).toBe(0) // ausgezahlt = getilgt
    expect(-sumLedger(end, 'interest')).toBeGreaterThan(2_000)
    expect(-sumLedger(end, 'interest')).toBeLessThanOrEqual(loan.payment * 12 - 120_000 + 12)
    expect(end.messages.some((m) => m.key === 'loanPaidOff')).toBe(true)
    expect(end.reports.at(-1)!.debt).toBe(0)
  })

  it('Zinsen im ersten Monat nur ab Auszahlungstag', () => {
    const s = advanceDays(createInitialState(1), 20, world) // 21. Januar
    const r = ok(takeLoan(s, 310_000, 60))
    const atClose = { ...r.state, day: 31 }
    const m = loanMonth(atClose)
    const full = (310_000 * r.state.finance.loans[0]!.rate) / 12
    expect(m.interest).toBe(Math.round((full * 11) / 31))
  })

  it('Sondertilgung mit Gebühr senkt die Rate, volle Tilgung beendet den Kredit', () => {
    const r = ok(takeLoan(createInitialState(1), 400_000, 36))
    const before = r.state.finance.loans[0]!
    const part = ok(repayLoan(r.state, before.id, 100_000)).state
    const after = part.finance.loans[0]!
    expect(after.balance).toBe(300_000)
    expect(after.payment).toBeLessThan(before.payment)
    expect(part.money).toBe(r.state.money - 100_000 - 1_000)
    expect(part.ledger.interest).toBe(-1_000)
    const done = ok(repayLoan(part, before.id, 10_000_000)).state
    expect(done.finance.loans).toEqual([])
    expect(done.money).toBe(part.money - 300_000 - 3_000)
    expect(repayLoan(done, before.id, 1)).toEqual({ ok: false, error: 'notFound' })
    const poor = { ...part, money: 50_000 }
    expect(repayLoan(poor, before.id, 100_000)).toEqual({ ok: false, error: 'noMoney' })
  })
})

describe('Fördermittel', () => {
  const withNet = (s: GameState) => ({ ...s, network: recomputeNetwork(s.network, world) })

  it('nur ländliche, unterversorgte Städte in der freigeschalteten Region', () => {
    const s = withNet(createInitialState(1))
    expect(grantEligibility(s, world, 'broadband', village.id)).toBeNull()
    expect(grantEligibility(s, world, 'broadband', bigCity.id)).toBe('tooLarge')
    expect(grantEligibility(s, world, 'mobile', outside.id)).toBe('locked')
    expect(grantEligibility(s, world, 'mobile', 99)).toBe('notFound')
    const fiber = {
      ...s,
      network: { ...s.network, tech: { ...s.network.tech, homeTechs: ['dsl' as const, 'vdsl' as const] } },
    }
    const built = ok(buildHome(fiber, world, village.id, 'vdsl', 0.5)).state
    expect(grantEligibility(built, world, 'broadband', village.id)).toBe('served')
    const applied = ok(applyForGrant(s, world, 'mobile', village.id)).state
    expect(grantEligibility(applied, world, 'mobile', village.id)).toBe('alreadyOpen')
  })

  it('Antrag → Bescheid nach Bearbeitungszeit → Auszahlung beim Mastbau', () => {
    const s = withNet(createInitialState(1))
    const applied = ok(applyForGrant(s, world, 'mobile', village.id))
    expect(applied.state.finance.grants[0]!.status).toBe('pending')
    const early = advanceDays(applied.state, SUBSIDIES.decisionDays - 1, world)
    expect(early.finance.grants[0]!.status).toBe('pending')
    const decided = advanceDays(early, 1, world)
    const grant = decided.finance.grants[0]!
    expect(grant.status).toBe('approved')
    expect(grant.expiresDay).toBe(decided.day + SUBSIDIES.validDays)
    expect(decided.messages.some((m) => m.key === 'grantApproved')).toBe(true)

    // Mast weit weg: keine Förderung; Mast in der Stadt: 50 % der Kosten
    const far = ok(buildMast(decided, { lat: 53.5, lon: 9.5 }))
    expect(claimMastSubsidy(far.state, world, far.id)).toBe(far.state)
    const near = ok(buildMast(decided, { lat: village.lat, lon: village.lon }, '2G'))
    const paid = claimMastSubsidy(near.state, world, near.id)
    const amount = MASTS['2G'].cost * SUBSIDIES.programs.mobile.share
    expect(paid.money).toBe(near.state.money + amount)
    expect(paid.ledger.subsidies).toBe(amount)
    expect(paid.finance.grants[0]).toMatchObject({ status: 'used', paid: amount })
    expect(paid.finance.subsidyUsed.mobile).toBe(amount)
    expect(paid.messages.at(-1)!.key).toBe('subsidyPaid')
  })

  it('Breitband: Anteil mit Höchstbetrag; Bescheide verfallen; Bau vor dem Bescheid wird abgelehnt', () => {
    const s = withNet(createInitialState(1))
    const approved = advanceDays(ok(applyForGrant(s, world, 'broadband', village.id)).state, 14, world)
    const home = ok(buildHome(approved, world, village.id, 'dsl', 1))
    const paid = claimHomeSubsidy(home.state, world, village.id, home.cost!)
    expect(paid.ledger.subsidies).toBe(Math.round(home.cost! * 0.5))
    expect(claimHomeSubsidy(home.state, world, village.id, 10_000_000).ledger.subsidies).toBe(
      SUBSIDIES.programs.broadband.maxPerCity,
    )

    const expired = advanceDays(approved, SUBSIDIES.validDays, world)
    expect(expired.finance.grants[0]!.status).toBe('expired')

    const pending = ok(applyForGrant(s, world, 'broadband', village.id)).state
    const builtEarly = ok(buildHome(pending, world, village.id, 'dsl', 0.5)).state
    const rejected = advanceDays(builtEarly, 14, world).finance.grants[0]!
    expect(rejected).toMatchObject({ status: 'rejected', rejection: 'notEligible' })
  })

  it('Fördertopf pro Jahr: leerer Topf lehnt ab, im neuen Jahr wieder voll', () => {
    let s = withNet(createInitialState(1))
    s = { ...s, finance: { ...s.finance, subsidyUsed: { ...s.finance.subsidyUsed, mobile: 600_000 } } }
    expect(remainingBudget(s.finance, 'mobile')).toBe(0)
    const decided = advanceSubsidies(
      { ...ok(applyForGrant(s, world, 'mobile', village.id)).state, day: 20 },
      world,
    )
    expect(decided.finance.grants[0]).toMatchObject({ status: 'rejected', rejection: 'budget' })
    const nextYear = advanceDays(s, 366, world)
    expect(nextYear.finance.subsidyYear).toBe(2028)
    expect(remainingBudget(nextYear.finance, 'mobile')).toBe(SUBSIDIES.programs.mobile.yearlyBudget)
  })

  it('höchstens drei offene Anträge je Programm', () => {
    const towns: City[] = [1, 2, 3, 4].map((i) => ({ ...village, id: 10 + i, lat: 52 + i / 10 }))
    const w: GameWorld = { cities: towns }
    let s = createInitialState(1)
    for (const c of towns.slice(0, 3)) s = ok(applyForGrant(s, w, 'mobile', c.id)).state
    expect(applyForGrant(s, w, 'mobile', towns[3]!.id)).toEqual({ ok: false, error: 'tooMany' })
    expect(applyForGrant(s, w, 'broadband', towns[3]!.id).ok).toBe(true)
  })
})
