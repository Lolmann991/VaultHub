import { describe, expect, it } from 'vitest'
import { EQUITY } from '../data/equity'
import { COUNTRY_DATA } from '../data/countries.generated'
import {
  acceptInvestor,
  buyback,
  buybackQuote,
  capitalIncrease,
  closeEquityMonth,
  companyValue,
  floatShares,
  goPublic,
  investorQuote,
  ipoQuote,
  ownShare,
  sharePrice,
} from '../equity'
import { ledgerTotals } from '../finance'
import type { City } from '../geo'
import { demandPriceIndex, localPriceFactor, priceIndexFor } from '../market'
import { estimatedMobileRevenue } from '../mobile/demand'
import { buildCable, buildDataCenter, buildMast, buildNode } from '../network/build'
import { recomputeNetwork } from '../network/topology'
import { createInitialState, type GameState } from '../state'
import { advanceDay, advanceDays } from '../tick'
import { advanceVictory, gameStats, victoryProgress } from '../victory'
import type { GameWorld } from '../world'

const hannover: City = { id: 1, name: 'Hannover', state: 'DE-NI', lat: 52.37, lon: 9.73, population: 500_000 }
const world: GameWorld = { cities: [hannover] }

function ok<T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> {
  if (!r.ok) throw new Error(JSON.stringify(r))
  return r as Extract<T, { ok: true }>
}

function start(): GameState {
  const s = createInitialState(1)
  return { ...s, network: recomputeNetwork(s.network, world) }
}

/** Firma mit dem gewünschten Firmenwert (über das Konto) */
function worth(value: number, s = start()): GameState {
  return { ...s, money: value }
}

/** Mast + Knoten + RZ in Hannover, damit es Kunden und Umsatz gibt */
function network(s: GameState): GameState {
  const dc = ok(buildDataCenter(s, { lat: 52.38, lon: 9.74 }))
  const node = ok(buildNode(dc.state, { lat: 52.375, lon: 9.735 }))
  const mast = ok(buildMast(node.state, { lat: hannover.lat, lon: hannover.lon }))
  let t = ok(buildCable(mast.state, { kind: 'mast', id: mast.id }, { kind: 'node', id: node.id })).state
  t = ok(buildCable(t, { kind: 'node', id: node.id }, { kind: 'dataCenter', id: dc.id })).state
  return { ...t, network: recomputeNetwork(t.network, world) }
}

describe('Firmenwert und Investoren', () => {
  it('Firmenwert aus Anlagen, Konto und Schulden', () => {
    const s = start()
    const v = companyValue(s)
    expect(v.assets).toBe(0)
    expect(v.value).toBe(s.money)
    const n = network(worth(10_000_000))
    const nv = companyValue(n)
    expect(nv.assets).toBeGreaterThan(0)
    expect(nv.value).toBeCloseTo(nv.assets * EQUITY.assetFactor + n.money, -1)
  })

  it('Investoren erst ab Mindestwert; Geld als Finanzierung, Anteil sinkt', () => {
    expect(investorQuote(start(), 'hanseKapital')).toEqual({ ok: false, error: 'value' })
    expect(investorQuote(worth(10_000_000), 'nordlichtVentures')).toEqual({ ok: false, error: 'value' })
    expect(investorQuote(worth(10_000_000), 'gibtsNicht')).toEqual({ ok: false, error: 'unknown' })
    const s = worth(10_000_000)
    const q = ok(investorQuote(s, 'hanseKapital')).quote
    // 10 % nach dem Einstieg, mit Abschlag auf den Wert vor dem Einstieg
    expect(q.ownShareAfter).toBeCloseTo(0.9, 3)
    expect(q.net).toBeCloseTo((10_000_000 / 9) * 0.85, -2)
    const t = ok(acceptInvestor(s, 'hanseKapital')).state
    expect(t.money).toBe(s.money + q.net)
    expect(ownShare(t.equity)).toBeCloseTo(0.9, 3)
    expect(ledgerTotals(t.ledger).operating).toBe(ledgerTotals(s.ledger).operating)
    expect(t.messages.at(-1)!.key).toBe('investorJoined')
    // Gleicher Investor nicht zweimal, zweite Runde erst nach der Sperrfrist
    expect(investorQuote(t, 'hanseKapital')).toEqual({ ok: false, error: 'taken' })
    const rich = { ...t, money: 100_000_000 }
    expect(investorQuote(rich, 'weserBeteiligung')).toEqual({ ok: false, error: 'cooldown' })
    const later = { ...rich, day: rich.day + EQUITY.roundCooldownDays }
    expect(investorQuote(later, 'weserBeteiligung').ok).toBe(true)
  })

  it('Mehrheit bleibt beim Spieler', () => {
    let s = worth(100_000_000)
    for (const id of ['hanseKapital', 'weserBeteiligung', 'nordlichtVentures']) {
      s = ok(acceptInvestor(s, id)).state
      s = { ...s, day: s.day + EQUITY.roundCooldownDays }
    }
    expect(ownShare(s.equity)).toBeCloseTo(0.9 * 0.85 * 0.8, 3)
    s = { ...s, regions: { ...s.regions, phase: 'deutschland' } }
    // 25 % an der Börse würden die Mehrheit kosten, 10 % gehen
    expect(ipoQuote(s, 0.25)).toEqual({ ok: false, error: 'control' })
    expect(ipoQuote(s, 0.1).ok).toBe(true)
  })
})

describe('Börse', () => {
  it('Börsengang erst ab Deutschland und Mindestwert', () => {
    expect(ipoQuote(worth(500_000_000), 0.25)).toEqual({ ok: false, error: 'phase' })
    const de = (v: number) => ({
      ...worth(v),
      regions: { ...start().regions, phase: 'deutschland' as const },
    })
    expect(ipoQuote(de(50_000_000), 0.25)).toEqual({ ok: false, error: 'value' })
    expect(ipoQuote(de(500_000_000), 0.33)).toEqual({ ok: false, error: 'stake' })
    const s = de(500_000_000)
    const q = ok(ipoQuote(s, 0.25)).quote
    expect(q.fee).toBeCloseTo(q.gross * EQUITY.ipoFee, -1)
    const t = ok(goPublic(s, 0.25)).state
    expect(t.equity.listed).toBe(true)
    expect(t.money).toBe(s.money + q.net)
    expect(floatShares(t.equity)).toBe(q.shares)
    expect(t.equity.priceHistory).toHaveLength(1)
    expect(ipoQuote(t, 0.1)).toEqual({ ok: false, error: 'listed' })
    expect(investorQuote(t, 'hanseKapital')).toEqual({ ok: false, error: 'listed' })
  })

  it('Kapitalerhöhung, Rückkauf, Dividende und Kursverlauf', () => {
    const base = { ...worth(500_000_000), regions: { ...start().regions, phase: 'deutschland' as const } }
    let s = ok(goPublic(base, 0.1)).state
    expect(capitalIncrease(s, 0.05)).toEqual({ ok: false, error: 'cooldown' })
    s = { ...s, day: s.day + EQUITY.roundCooldownDays }
    const before = s.money
    s = ok(capitalIncrease(s, 0.05)).state
    expect(s.money).toBeGreaterThan(before)
    expect(ownShare(s.equity)).toBeCloseTo(0.9 * 0.95, 3)
    // Rückkauf kostet Geld, erhöht den eigenen Anteil
    const bq = ok(buybackQuote(s, 0.05)).quote
    const own = ownShare(s.equity)
    const b = ok(buyback(s, 0.05)).state
    expect(b.money).toBe(s.money - bq.cost)
    expect(ownShare(b.equity)).toBeGreaterThan(own)
    expect(bq.cost).toBeGreaterThan(0)
    // Dividende: 30 % des Betriebsergebnisses × fremder Anteil
    const profit = { ...b, ledger: { ...b.ledger, mobileTariffs: 1_000_000 } }
    const m = closeEquityMonth(profit)
    const outside = 1 - ownShare(b.equity)
    expect(m.ledger.dividends).toBeCloseTo(-1_000_000 * outside * EQUITY.payoutRatio, -1)
    expect(m.equity.dividendsPaid).toBe(-m.ledger.dividends!)
    expect(m.equity.priceHistory).toHaveLength(b.equity.priceHistory.length + 1)
    expect(m.rng).not.toBe(b.rng)
  })

  it('Kurs schwankt in Grenzen, deterministisch je Startwert', () => {
    const base = { ...worth(500_000_000), regions: { ...start().regions, phase: 'deutschland' as const } }
    const listed = ok(goPublic(base, 0.25)).state
    let a = listed
    for (let i = 0; i < 40; i++) a = closeEquityMonth(a)
    let b = listed
    for (let i = 0; i < 40; i++) b = closeEquityMonth(b)
    expect(a.equity.priceHistory).toEqual(b.equity.priceHistory)
    const s = a.equity.sentiment
    expect(s).toBeGreaterThanOrEqual(EQUITY.sentiment.min)
    expect(s).toBeLessThanOrEqual(EQUITY.sentiment.max)
    expect(sharePrice(a)).toBeGreaterThan(0)
    expect(new Set(a.equity.priceHistory.map((p) => p.price)).size).toBeGreaterThan(5)
    expect(JSON.parse(JSON.stringify(a))).toEqual(a)
  })

  it('Ohne fremde Anteile keine Dividende', () => {
    const s = { ...start(), ledger: { ...start().ledger, mobileTariffs: 1_000_000 } }
    const m = closeEquityMonth(s)
    expect(m.ledger.dividends ?? 0).toBe(0)
    expect(m.rng).toBe(s.rng) // nicht an der Börse: kein Zufall verbraucht
  })
})

describe('Kaufkraft-Preise', () => {
  it('Tarifpreis im Land folgt der Kaufkraft, Nachfrage bleibt vergleichbar', () => {
    const m = start().market
    expect(m.regionalPricing).toBe(true)
    expect(localPriceFactor(m, 'DE')).toBe(1)
    const india = COUNTRY_DATA.IN!.priceIndex / COUNTRY_DATA.DE!.priceIndex
    expect(localPriceFactor(m, 'IN')).toBeCloseTo(india, 6)
    expect(demandPriceIndex(m, 'IN')).toBeCloseTo(1, 6)
    const off = { ...m, regionalPricing: false }
    expect(localPriceFactor(off, 'IN')).toBe(1)
    expect(demandPriceIndex(off, 'IN')).toBe(priceIndexFor(off, 'IN'))
    // Ereignisse (Preisänderung im Spielstand) wirken weiter auf die Nachfrage
    const event = { ...m, priceIndex: { ...m.priceIndex, IN: COUNTRY_DATA.IN!.priceIndex * 1.2 } }
    expect(demandPriceIndex(event, 'IN')).toBeCloseTo(1.2, 6)
  })

  it('Monatsrate je Tarif für die Anzeige', () => {
    let s = network(worth(10_000_000))
    expect(estimatedMobileRevenue(s.mobile)).toBe(0)
    s = advanceDays(s, 75, world)
    expect(estimatedMobileRevenue(s.mobile)).toBeGreaterThan(0)
    const id = s.mobile.tariffs[0]!.id
    expect(estimatedMobileRevenue(s.mobile, id)).toBeLessThanOrEqual(estimatedMobileRevenue(s.mobile))
  })
})

describe('Sieg', () => {
  function supplied(s: GameState, surface: number): GameState {
    const derived = {
      ...s.network.derived,
      cityCoverage: { 1: 1 },
      managedHomes: { 1: { technology: 'dsl' as const, degree: 1, households: 250_000 } },
      satelliteSurface: surface,
    }
    return {
      ...s,
      regions: { ...s.regions, phase: 'welt' },
      network: { ...s.network, derived },
    }
  }

  it('erst in der Phase Welt mit versorgter Bevölkerung und Fläche, einmalig', () => {
    const s = start()
    const notYet = { ...supplied(s, 1), regions: { ...s.regions, phase: 'europa' as const } }
    expect(advanceVictory(notYet, world).victory).toBeNull()
    expect(advanceVictory(supplied(s, 0.5), world).victory).toBeNull()
    expect(victoryProgress(supplied(s, 0.5), world)).toMatchObject({ supply: 1, surface: 0.5, done: false })
    const won = advanceVictory(supplied(s, 1), world)
    expect(won.victory).toMatchObject({ day: s.day })
    expect(won.messages.at(-1)!.key).toBe('victory')
    // Endlosspiel: kein zweites Mal
    const nextDay = { ...won, day: won.day + 1 }
    expect(advanceVictory(nextDay, world)).toBe(nextDay)
    // Unvollständige Weltdaten: noch kein Sieg
    expect(advanceVictory(supplied(s, 1), { ...world, loadedPhase: 'europa' }).victory).toBeNull()
  })

  it('Statistik und Spiel läuft nach dem Sieg weiter', () => {
    let s = network(worth(10_000_000))
    s = advanceDays(s, 75, world)
    const stats = gameStats(s)
    expect(stats.days).toBe(s.day)
    expect(stats.masts).toBe(1)
    expect(stats.dataCenters).toBe(1)
    expect(stats.cableKm).toBeGreaterThan(0)
    expect(stats.revenue).toBeGreaterThan(0)
    expect(stats.mobileCustomers).toBeGreaterThan(0)
    const won = { ...s, victory: { day: s.day, stats } }
    const after = advanceDay(won, world)
    expect(after.day).toBe(won.day + 1)
    expect(after.victory).toBe(won.victory)
  })
})
