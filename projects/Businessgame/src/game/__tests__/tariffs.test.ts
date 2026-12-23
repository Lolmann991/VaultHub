import { flowCity, isRotationDay, rotationEvery, type FlowRow } from '../customers/flow'
import { BALANCING } from '../data/balancing'
import { satisfactionOf } from '../mobile/satisfaction'
import { describe, expect, it } from 'vitest'
import { DEMAND, START_TARIFF, TARIFF_OPTIONS } from '../data/tariffs'
import type { City } from '../geo'
import { createMarketState } from '../market'
import { cityMobileCustomers, mobileRevenue, updateMobileCustomers } from '../mobile/demand'
import { attraction, effectiveGeneration, marketValue, offerFor } from '../mobile/pricing'
import {
  createTariff,
  deleteTariff,
  setTariffStatus,
  tariffCustomers,
  updateTariff,
  validateTariff,
} from '../mobile/tariffs'
import {
  createMobileState,
  type MobileState,
  type MobileTariff,
  type MobileTariffSpec,
} from '../mobile/types'
import { emptyDerived, type NetworkDerived } from '../network/types'
import { createInitialState } from '../state'
import type { GameWorld } from '../world'

const spec = (patch: Partial<MobileTariffSpec> = {}): MobileTariffSpec => ({ ...START_TARIFF, ...patch })
const tariff = (id: number, patch: Partial<MobileTariff> = {}): MobileTariff => ({
  id,
  status: 'active',
  ...START_TARIFF,
  ...patch,
})

describe('Marktwert', () => {
  it('mehr Leistung ist mehr wert', () => {
    expect(marketValue(spec({ minutes: 'flat' }), '2G')).toBeGreaterThan(
      marketValue(spec({ minutes: 100 }), '2G'),
    )
    expect(marketValue(spec({ dataGb: 10 }), '4G')).toBeGreaterThan(marketValue(spec({ dataGb: 1 }), '4G'))
  })

  it('Datenvolumen bringt im 2G-Netz kaum etwas', () => {
    const big = spec({ dataGb: 50, maxGeneration: '5G' })
    expect(marketValue(big, '4G') - marketValue(big, '2G')).toBeGreaterThan(20)
  })

  it('die Tarif-Grenze begrenzt die nutzbare Netzgeneration', () => {
    expect(effectiveGeneration('3G', '5G')).toBe('3G')
    expect(effectiveGeneration('5G', '2G')).toBe('2G')
    expect(marketValue(spec({ dataGb: 10, maxGeneration: '2G' }), '4G')).toBe(
      marketValue(spec({ dataGb: 10, maxGeneration: '2G' }), '2G'),
    )
  })
})

describe('Nachfrage', () => {
  it('ein Tarif zum Marktwert ist so attraktiv wie die Konkurrenz', () => {
    const s = spec({ termMonths: 1 })
    expect(attraction({ ...s, price: marketValue(s, '2G') }, '2G')).toBeCloseTo(1, 2)
  })

  it('teurer = weniger attraktiv', () => {
    expect(attraction(spec({ price: 20 }), '2G')).toBeLessThan(attraction(spec({ price: 10 }), '2G'))
  })

  it('Anteile der Tarife ergeben zusammen 1, Nachfrage bleibt unter dem Maximum', () => {
    const o = offerFor([tariff(1), tariff(2, { price: 5 }), tariff(3, { status: 'retired' })], '2G')
    expect([...o.shares.values()].reduce((a, b) => a + b, 0)).toBeCloseTo(1)
    expect(o.shares.has(3)).toBe(false)
    expect(o.shares.get(2)!).toBeGreaterThan(o.shares.get(1)!)
    expect(o.adoption).toBeLessThan(DEMAND.maxAdoption)
  })

  it('gleiche Tarife mehrfach anzubieten steigert die Nachfrage nur wenig', () => {
    const one = offerFor([tariff(1)], '2G').adoption
    const five = offerFor(
      [1, 2, 3, 4, 5].map((id) => tariff(id)),
      '2G',
    ).adoption
    expect(five).toBeGreaterThan(one)
    expect(five).toBeLessThan(one * 2)
  })

  it('ohne aktive Tarife gibt es keine Nachfrage', () => {
    expect(offerFor([tariff(1, { status: 'retired' })], '2G').adoption).toBe(0)
  })
})

describe('Kunden je Tarif', () => {
  const city: City = { id: 7, name: 'Teststadt', state: 'DE-NI', lat: 52, lon: 9, population: 100_000 }
  const world: GameWorld = { cities: [city] }
  const net: NetworkDerived = {
    ...emptyDerived(),
    cityCoverage: { 7: 1 },
    cityCapacity: { 7: 50_000 },
    cityGeneration: { 7: '2G' },
    dataCenterCapacity: 100_000,
  }
  const run = (m: MobileState, days: number) => {
    for (let i = 0; i < days; i++) m = updateMobileCustomers(m, ctx(net))
    return m
  }
  const ctx = (n: NetworkDerived) => ({ net: n, world, market: createMarketState(), image: 0.5 })
  const mobile = (tariffs: MobileTariff[]): MobileState => ({
    ...createMobileState(),
    tariffs,
    nextTariffId: 9,
  })

  it('günstiger Tarif gewinnt mehr Kunden', () => {
    const m = run(mobile([tariff(1, { price: 15 }), tariff(2, { price: 8 })]), 200)
    expect(tariffCustomers(m, 2)).toBeGreaterThan(tariffCustomers(m, 1))
  })

  it('Preiserhöhung kostet Kunden', () => {
    let m = run(mobile([tariff(1, { termMonths: 1 })]), 200)
    const before = tariffCustomers(m, 1)
    m = run({ ...m, tariffs: [tariff(1, { termMonths: 1, price: 25 })] }, 100)
    expect(tariffCustomers(m, 1)).toBeLessThan(before * 0.5)
  })

  it('lange Laufzeit bremst Kündigungen', () => {
    const raise = (term: 1 | 24) => {
      let m = run(mobile([tariff(1, { termMonths: term })]), 200)
      const before = tariffCustomers(m, 1)
      m = run({ ...m, tariffs: [tariff(1, { termMonths: term, price: 25 })] }, 10)
      return tariffCustomers(m, 1) / before
    }
    expect(raise(24)).toBeGreaterThan(raise(1))
  })

  it('Kunden eines eingestellten Tarifs wechseln zu den anderen', () => {
    let m = run(mobile([tariff(1), tariff(2)]), 200)
    m = run({ ...m, tariffs: [tariff(1, { status: 'retired' }), tariff(2)] }, 365)
    expect(tariffCustomers(m, 1)).toBe(0)
    expect(tariffCustomers(m, 2)).toBeGreaterThan(10_000)
  })

  it('Überlastung bremst die Kunden kurz über der Kapazität, auch mit neuem Tarif', () => {
    const small: NetworkDerived = { ...net, cityCapacity: { 7: 1_500 } }
    let m = mobile([tariff(1)])
    for (let i = 0; i < 200; i++) m = updateMobileCustomers(m, ctx(small))
    expect(cityMobileCustomers(m, 7)).toBeGreaterThan(1_350)
    expect(cityMobileCustomers(m, 7)).toBeLessThanOrEqual(1_500 * 1.15)
    expect(m.cities[7]!.satisfaction.congestion).toBeLessThan(1)
    m = { ...m, tariffs: [...m.tariffs, tariff(2, { kind: 'prepaid', termMonths: 1, price: 6 })] }
    for (let i = 0; i < 200; i++) {
      m = updateMobileCustomers(m, ctx(small))
      expect(cityMobileCustomers(m, 7)).toBeLessThanOrEqual(1_500 * 1.15)
    }
    expect(tariffCustomers(m, 2)).toBeGreaterThan(tariffCustomers(m, 1))
  })

  it('Prepaid bringt pro Kunde weniger ein', () => {
    const base = { ...createMobileState(), customerDays: { 1: 3_000, 2: 3_000 } }
    const r = mobileRevenue(
      {
        ...base,
        tariffs: [tariff(1, { price: 10 }), tariff(2, { price: 10, kind: 'prepaid', termMonths: 1 })],
      },
      30,
    )
    expect(r).toBe(Math.round(1_000 + 1_000 * DEMAND.prepaidRevenueFactor))
  })
})

describe('Tarife verwalten', () => {
  it('neues Spiel startet mit einem Basis-Tarif', () => {
    const s = createInitialState(1)
    expect(s.mobile.tariffs).toHaveLength(1)
    expect(s.mobile.tariffs[0]).toMatchObject({ id: 1, name: START_TARIFF.name, status: 'active' })
  })

  it('prüft Name und Preis', () => {
    expect(validateTariff(spec({ name: '  ' }))).toContain('nameEmpty')
    expect(validateTariff(spec({ name: 'x'.repeat(30) }))).toContain('nameTooLong')
    expect(validateTariff(spec({ price: -1 }))).toContain('priceInvalid')
    expect(validateTariff(spec({ price: Number.NaN }))).toContain('priceInvalid')
    expect(validateTariff(spec())).toEqual([])
  })

  it('legt Tarife an, rundet Preise und setzt Prepaid auf 1 Monat Laufzeit', () => {
    const r = createTariff(
      createInitialState(1),
      spec({ name: ' Prepaid S ', kind: 'prepaid', price: 4.999 }),
    )
    if (!r.ok) throw new Error(r.errors.join())
    expect(r.state.mobile.tariffs.at(-1)).toMatchObject({ id: 2, name: 'Prepaid S', price: 5, termMonths: 1 })
  })

  it('begrenzt die Zahl aktiver Tarife', () => {
    let s = createInitialState(1)
    for (let i = 1; i < TARIFF_OPTIONS.maxActive; i++) {
      const r = createTariff(s, spec({ name: `T${i}` }))
      if (!r.ok) throw new Error()
      s = r.state
    }
    expect(createTariff(s, spec({ name: 'zu viel' }))).toEqual({ ok: false, errors: ['tooMany'] })
  })

  it('ändert, stellt ein und löscht Tarife', () => {
    let s = createInitialState(1)
    const u = updateTariff(s, 1, spec({ price: 12.5 }))
    if (!u.ok) throw new Error()
    s = u.state
    expect(s.mobile.tariffs[0]!.price).toBe(12.5)
    const r = setTariffStatus(s, 1, 'retired')
    if (!r.ok) throw new Error()
    expect(r.state.mobile.tariffs[0]!.status).toBe('retired')
    const withCustomers = { ...r.state, mobile: { ...r.state.mobile, customers: { 5: { 1: 10 } } } }
    expect(deleteTariff(withCustomers, 1)).toEqual({ ok: false, errors: ['hasCustomers'] })
    const d = deleteTariff(r.state, 1)
    expect(d.ok && d.state.mobile.tariffs).toEqual([])
  })
})

describe('Rollierende Kundenrechnung', () => {
  const rows = (current: number): FlowRow[] => [
    { tariffId: 1, current, target: 1_000, sat: satisfactionOf(tariff(1), '2G', 1, 1, 0.5), termFactor: 1 },
  ]
  const month = () => ({ gained: 0, switched: 0, lost: {} })

  it('drei Tage auf einmal entsprechen fast drei einzelnen Tagen', () => {
    let current = 100
    for (let i = 0; i < 3; i++) current = flowCity(rows(current), 1_000, false, DEMAND, month()).after[1]!
    const once = flowCity(rows(100), 1_000, false, DEMAND, month(), 3).after[1]!
    expect(once).toBeCloseTo(current, -1)
  })

  it('bis zur Grenze rechnet jede Stadt täglich, darüber rollierend', () => {
    expect(rotationEvery(BALANCING.customerCitiesPerDay, BALANCING.customerCitiesPerDay)).toBe(1)
    expect(rotationEvery(BALANCING.customerCitiesPerDay * 2 + 1, BALANCING.customerCitiesPerDay)).toBe(3)
    expect(isRotationDay(5, undefined, 3)).toBe(true)
    expect([0, 1, 2].filter((d) => isRotationDay(5, d, 3))).toEqual([1])
  })

  it('viele Städte: rollierend fast gleiche Kunden und Einnahmen wie täglich', () => {
    const n = 2 * 3_000 + 1
    const cities: City[] = Array.from({ length: n }, (_, i) => ({
      id: i + 1,
      name: `S${i}`,
      state: 'DE-NI',
      lat: 52,
      lon: 9,
      population: 1_000,
    }))
    const all = <T>(v: T) => Object.fromEntries(cities.map((c) => [c.id, v]))
    const net: NetworkDerived = {
      ...emptyDerived(),
      cityCoverage: all(1),
      cityCapacity: all(1_000),
      cityGeneration: all('2G' as const),
      dataCenterCapacity: 10_000_000,
    }
    const base = { net, world: { cities }, market: createMarketState(), image: 0.5 }
    const start: MobileState = { ...createMobileState(), tariffs: [tariff(1)], nextTariffId: 2 }
    let daily = start
    let rolling = start
    for (let day = 0; day < 60; day++) {
      daily = updateMobileCustomers(daily, base)
      rolling = updateMobileCustomers(rolling, { ...base, day })
    }
    const total = (m: MobileState) => tariffCustomers(m, 1)
    expect(total(rolling)).toBeGreaterThan(0)
    expect(Math.abs(total(rolling) / total(daily) - 1)).toBeLessThan(0.05)
    expect(Math.abs(rolling.customerDays[1]! / daily.customerDays[1]! - 1)).toBeLessThan(0.05)
  }, 60_000)
})
