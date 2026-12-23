import { describe, expect, it } from 'vitest'
import { SATISFACTION } from '../data/customers'
import { START_TARIFF } from '../data/tariffs'
import type { City } from '../geo'
import { createMarketState, type MarketState } from '../market'
import { monthLost, overallSatisfaction, totalMobileCustomers, updateMobileCustomers } from '../mobile/demand'
import { attraction, marketValue } from '../mobile/pricing'
import {
  churnRate,
  churnReasonWeights,
  congestionFactor,
  priceScore,
  problemsOf,
} from '../customers/satisfaction'
import { satisfactionOf, speedScore } from '../mobile/satisfaction'
import { tariffCustomers } from '../mobile/tariffs'
import { createMobileState, type MobileState, type MobileTariff } from '../mobile/types'
import { emptyDerived, type NetworkDerived } from '../network/types'
import { createInitialState } from '../state'
import { closeMonth } from '../tick'
import type { GameWorld } from '../world'

const tariff = (id: number, patch: Partial<MobileTariff> = {}): MobileTariff => ({
  id,
  status: 'active',
  ...START_TARIFF,
  ...patch,
})

describe('Teilnoten', () => {
  it('Preisnote: günstig = 1, teurer = schlechter', () => {
    expect(priceScore(0.5)).toBe(1)
    expect(priceScore(SATISFACTION.priceFullUpTo)).toBe(1)
    expect(priceScore(1)).toBeLessThan(1)
    expect(priceScore(1.5)).toBeLessThan(priceScore(1))
    expect(priceScore(5)).toBe(0)
  })

  it('Telefonie braucht kein schnelles Netz, viel Datenvolumen schon', () => {
    const voice = { dataGb: 0, maxGeneration: '5G' } as const
    const unlimited = { dataGb: 'unlimited', maxGeneration: '5G' } as const
    expect(speedScore(voice, '2G')).toBe(1)
    expect(speedScore(unlimited, '2G')).toBeLessThan(0.2)
    expect(speedScore(unlimited, '4G')).toBeGreaterThan(speedScore(unlimited, '2G'))
    expect(speedScore(unlimited, '5G')).toBe(1)
  })

  it('Überlastung: bis 95 % kein Effekt, danach schnell schlechter', () => {
    expect(congestionFactor(0.5)).toBe(1)
    expect(congestionFactor(SATISFACTION.congestionStart)).toBe(1)
    expect(congestionFactor(1.05)).toBeLessThan(1)
    expect(congestionFactor(SATISFACTION.congestionMax)).toBe(0)
  })

  it('teure Tarife machen unzufrieden und werden als Grund genannt', () => {
    const fair = satisfactionOf(tariff(1, { price: 6 }), '2G', 1, 1, 0.5)
    const pricey = satisfactionOf(tariff(1, { price: 20 }), '2G', 1, 1, 0.5)
    expect(pricey.total).toBeLessThan(fair.total)
    expect(problemsOf(pricey)[0]).toBe('price')
    expect(problemsOf(fair)).not.toContain('price')
  })

  it('Unzufriedene kündigen öfter, Gründe ergeben zusammen 1', () => {
    expect(churnRate(0.2)).toBeGreaterThan(churnRate(0.9))
    const w = churnReasonWeights(satisfactionOf(tariff(1, { price: 20 }), '2G', 1, 0.3, 0.5))
    const sum = Object.values(w).reduce((s, x) => s + x, 0)
    expect(sum).toBeCloseTo(1)
    expect(w.price).toBeGreaterThan(w.image)
  })
})

describe('Marktpreis', () => {
  it('höherer Preisindex macht denselben Tarif günstiger im Vergleich', () => {
    expect(marketValue(START_TARIFF, '2G', 1.2)).toBeGreaterThan(marketValue(START_TARIFF, '2G', 1))
    expect(attraction(START_TARIFF, '2G', 1.2)).toBeGreaterThan(attraction(START_TARIFF, '2G', 1))
    const s1 = satisfactionOf(tariff(1), '2G', 1, 1, 0.5)
    const s2 = satisfactionOf(tariff(1), '2G', 1.2, 1, 0.5)
    expect(s2.price).toBeGreaterThan(s1.price)
  })
})

describe('Kundenbewegung', () => {
  const cities: City[] = [
    { id: 1, name: 'A', state: 'DE-NI', lat: 52, lon: 9, population: 100_000 },
    { id: 2, name: 'B', state: 'DE-NI', lat: 53, lon: 9, population: 100_000 },
  ]
  const world: GameWorld = { cities }
  const net: NetworkDerived = {
    ...emptyDerived(),
    cityCoverage: { 1: 1, 2: 1 },
    cityCapacity: { 1: 100_000, 2: 100_000 },
    cityGeneration: { 1: '2G', 2: '2G' },
    dataCenterCapacity: 1_000_000,
  }
  const run = (m: MobileState, days: number, n = net, market: MarketState = createMarketState()) => {
    for (let i = 0; i < days; i++) m = updateMobileCustomers(m, { net: n, world, market, image: 0.5 })
    return m
  }
  const mobile = (tariffs: MobileTariff[]): MobileState => ({ ...createMobileState(), tariffs })

  it('zählt Neukunden und speichert die Zufriedenheit je Stadt', () => {
    const m = run(mobile([tariff(1, { termMonths: 1 })]), 30)
    expect(m.month.gained).toBeGreaterThan(1_000)
    expect(m.month.gained - monthLost(m)).toBeCloseTo(totalMobileCustomers(m), 0)
    expect(m.cities[1]!.satisfaction.total).toBeGreaterThan(0)
    expect(m.cities[1]!.utilization).toBeLessThan(1)
    expect(overallSatisfaction(m)!.total).toBeCloseTo(m.cities[1]!.satisfaction.total)
  })

  it('zu teure Tarife: mehr Kündigungen, Hauptgrund Preis', () => {
    const cheap = run(mobile([tariff(1, { termMonths: 1, price: 6 })]), 120)
    const raise = (m: MobileState, price: number) =>
      run(
        { ...m, tariffs: [tariff(1, { termMonths: 1, price })], month: { gained: 0, lost: {}, switched: 0 } },
        30,
      )
    const a = raise(cheap, 6)
    const b = raise(cheap, 14)
    expect(monthLost(b)).toBeGreaterThan(monthLost(a) * 3)
    const lost = b.month.lost
    expect(lost.price!).toBeGreaterThan((lost.speed ?? 0) + (lost.image ?? 0) + (lost.other ?? 0))
  })

  it('Wechsel zwischen eigenen Tarifen zählen nicht als Kündigung', () => {
    let m = run(mobile([tariff(1, { termMonths: 1 })]), 200)
    m = { ...m, month: { gained: 0, lost: {}, switched: 0 } }
    m = run(
      { ...m, tariffs: [tariff(1, { termMonths: 1, status: 'retired' }), tariff(2, { termMonths: 1 })] },
      60,
    )
    expect(tariffCustomers(m, 1)).toBeLessThan(100)
    expect(m.month.switched).toBeGreaterThan(10_000)
    expect(monthLost(m)).toBeLessThan(m.month.switched * 0.2)
  })

  it('Überlastung senkt die Zufriedenheit nur in der betroffenen Stadt', () => {
    const tight: NetworkDerived = { ...net, cityCapacity: { 1: 2_000, 2: 100_000 } }
    const m = run(mobile([tariff(1)]), 150, tight)
    expect(m.cities[1]!.utilization).toBeGreaterThan(1)
    expect(m.cities[1]!.satisfaction.total).toBeLessThan(m.cities[2]!.satisfaction.total)
    expect(problemsOf(m.cities[1]!.satisfaction)).toContain('congestion')
  })

  it('ohne Netz kündigen die Kunden mit Grund „kein Netz“', () => {
    let m = run(mobile([tariff(1)]), 100)
    m = { ...m, month: { gained: 0, lost: {}, switched: 0 } }
    m = run(m, 60, { ...net, cityCoverage: {}, cityCapacity: {} })
    expect(totalMobileCustomers(m)).toBe(0)
    expect(m.month.lost.noService!).toBeGreaterThan(1_000)
    expect(m.cities).toEqual({})
  })
})

describe('Monatsabschluss', () => {
  const world: GameWorld = {
    cities: [{ id: 1, name: 'Hannover', state: 'DE-NI', lat: 52, lon: 9, population: 500_000 }],
  }
  const withCustomers = (satisfaction: number, utilization: number) => {
    const s = createInitialState(1)
    const sat = { total: satisfaction, price: satisfaction, speed: 1, congestion: 1, image: 0.5 }
    return {
      ...s,
      day: 31,
      mobile: {
        ...s.mobile,
        customers: { 1: { 1: 1_000 } },
        cities: { 1: { satisfaction: sat, utilization } },
        month: { gained: 1_200, lost: { price: 200 }, switched: 0 },
      },
    }
  }

  it('Image folgt der Zufriedenheit, Bericht enthält Kunden', () => {
    const s = closeMonth(withCustomers(0.9, 0.5), world)
    expect(s.image).toBeGreaterThan(0.5)
    expect(s.reports[0]!.customers).toEqual({ total: 1_000, gained: 1_200, lost: 200, satisfaction: 0.9 })
    expect(s.mobile.month).toEqual({ gained: 0, lost: {}, switched: 0 })
    expect(closeMonth(withCustomers(0.2, 0.5), world).image).toBeLessThan(0.5)
  })

  it('warnt vor Überlastung und Unzufriedenheit', () => {
    const s = closeMonth(withCustomers(0.3, 1.08), world)
    const keys = s.messages.map((m) => m.key)
    expect(keys).toContain('overloaded')
    expect(keys).toContain('unhappy')
    expect(s.messages.find((m) => m.key === 'overloaded')!.params).toMatchObject({
      city: 'Hannover',
      percent: 108,
    })
    expect(closeMonth(withCustomers(0.9, 0.5), world).messages.map((m) => m.key)).not.toContain('overloaded')
  })
})
