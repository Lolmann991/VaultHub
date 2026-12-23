import { describe, expect, it } from 'vitest'
import { HOME_TECH, START_HOME_TARIFF } from '../data/home'
import { dataCenterLevel, DATA_CENTER, MAX_DATA_CENTER_LEVEL } from '../data/network'
import type { City } from '../geo'
import { householdsOf } from '../geo'
import { estimatedHomeRevenue, totalHomeCustomers } from '../home/demand'
import {
  comboShareOf,
  effectiveHomePrice,
  homeAttraction,
  homeMarketValue,
  homeOfferFor,
} from '../home/pricing'
import { createHomeTariff, validateHomeTariff } from '../home/tariffs'
import type { HomeTariff } from '../home/types'
import { totalMobileCustomers } from '../mobile/demand'
import {
  buildCable,
  buildDataCenter,
  buildMast,
  buildNode,
  quoteCable,
  quoteDataCenterUpgrade,
  upgradeDataCenter,
} from '../network/build'
import { maintenanceCost } from '../network/economy'
import { buildHome, quoteHome } from '../network/homeBuild'
import { linkStatus, recomputeNetwork } from '../network/topology'
import type { EntityRef } from '../network/types'
import { createInitialState, type GameState } from '../state'
import { advanceDays } from '../tick'
import type { GameWorld } from '../world'

const town: City = { id: 1, name: 'Kleinstadt', state: 'DE-NI', lat: 52.5, lon: 9.5, population: 40_000 }
const big: City = { id: 2, name: 'Großstadt', state: 'DE-NI', lat: 52.37, lon: 9.73, population: 500_000 }
const world: GameWorld = { cities: [town, big] }
const households = householdsOf(town)

function ok<T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> {
  if (!r.ok) throw new Error(JSON.stringify(r))
  return r as Extract<T, { ok: true }>
}

/** Rechenzentrum neben der Kleinstadt plus Ortsnetz (DSL) mit Kabel direkt ans Rechenzentrum. */
function townNetwork(degree = 1) {
  let s: GameState = createInitialState(1)
  const dc = ok(buildDataCenter(s, { lat: 52.52, lon: 9.52 }))
  s = dc.state
  const home = ok(buildHome(s, world, town.id, 'dsl', degree))
  s = home.state
  s = ok(buildCable(s, { kind: 'home', id: home.id }, { kind: 'dataCenter', id: dc.id })).state
  s = { ...s, network: recomputeNetwork(s.network, world) }
  return {
    s,
    dc: { kind: 'dataCenter', id: dc.id } as EntityRef,
    home: { kind: 'home', id: home.id } as EntityRef,
  }
}

const tariff = (id: number, patch: Partial<HomeTariff> = {}): HomeTariff => ({
  id,
  status: 'active',
  ...START_HOME_TARIFF,
  ...patch,
})

describe('Stadtausbau', () => {
  it('Kosten und Bauzeit hängen von Haushalten, Technik und Ausbaugrad ab', () => {
    const net = createInitialState(1).network
    const full = ok(quoteHome(net, world, town.id, 'dsl', 1)).quote
    const half = ok(quoteHome(net, world, town.id, 'dsl', 0.5)).quote
    expect(full.cost).toBe(Math.round(households * HOME_TECH.dsl.costPerHousehold))
    expect(half.cost).toBeLessThan(full.cost)
    expect(half.buildDays).toBeLessThanOrEqual(full.buildDays)
    expect(quoteHome(net, world, town.id, 'fiber', 1)).toEqual({ ok: false, reason: 'needsResearch' })
    expect(quoteHome(net, world, 999, 'dsl', 1)).toEqual({ ok: false, reason: 'notFound' })
  })

  it('baut das Ortsnetz und bucht die Kosten unter „Bau“', () => {
    const s0 = createInitialState(1)
    const r = ok(buildHome(s0, world, town.id, 'dsl', 0.75))
    const area = r.state.network.homes[0]!
    expect(area).toMatchObject({
      cityId: town.id,
      technology: 'dsl',
      degree: 0.75,
      households,
      upgrade: null,
    })
    expect(area.buildDaysLeft).toBeGreaterThan(0)
    expect(s0.money - r.state.money).toBe(Math.round(households * 0.75 * HOME_TECH.dsl.costPerHousehold))
    expect(r.state.ledger.construction).toBeLessThan(0)
  })

  it('Ausbaugrad erhöhen kostet nur die zusätzlichen Haushalte, Rückbau geht nicht', () => {
    let { s } = townNetwork(0.5)
    expect(quoteHome(s.network, world, town.id, 'dsl', 0.75)).toEqual({ ok: false, reason: 'stillBuilding' })
    s = advanceDays(s, 60, world)
    const up = ok(quoteHome(s.network, world, town.id, 'dsl', 1))
    expect(up.upgrade).toBe(true)
    expect(up.quote.cost).toBe(Math.round(households * 0.5 * HOME_TECH.dsl.costPerHousehold))
    expect(quoteHome(s.network, world, town.id, 'dsl', 0.5)).toEqual({ ok: false, reason: 'notAnUpgrade' })
    s = ok(buildHome(s, world, town.id, 'dsl', 1)).state
    expect(s.network.homes[0]!.degree).toBe(0.5) // läuft noch
    s = advanceDays(s, up.quote.buildDays, world)
    expect(s.network.homes[0]!).toMatchObject({ degree: 1, upgrade: null })
    expect(s.messages.map((m) => m.key)).toContain('homeUpgradeDone')
  })
})

describe('Anbindung', () => {
  it('Ortsnetz geht direkt ans Rechenzentrum oder an einen Knoten, nicht an einen Mast', () => {
    let s = createInitialState(1)
    const home = ok(buildHome(s, world, town.id, 'dsl', 0.5))
    s = home.state
    const node = ok(buildNode(s, { lat: 52.51, lon: 9.51 }))
    s = node.state
    const mast = ok(buildMast(s, { lat: 52.5, lon: 9.5 }))
    s = mast.state
    const h: EntityRef = { kind: 'home', id: home.id }
    expect(quoteCable(s.network, h, { kind: 'node', id: node.id }).ok).toBe(true)
    expect(quoteCable(s.network, h, { kind: 'mast', id: mast.id })).toEqual({
      ok: false,
      reason: 'invalidCable',
    })
    s = ok(buildCable(s, { kind: 'node', id: node.id }, h)).state
    // Richtung wird normalisiert: Ortsnetz → Knoten
    expect(s.network.cables[0]!.from).toEqual(h)
    expect(quoteCable(s.network, h, { kind: 'node', id: node.id })).toEqual({
      ok: false,
      reason: 'duplicateCable',
    })
  })

  it('ist online, sobald Ortsnetz, Kabel und Rechenzentrum fertig sind', () => {
    const net0 = townNetwork()
    const home = net0.home
    let s = net0.s
    expect(linkStatus(s.network, home)).toBe('building')
    s = advanceDays(s, DATA_CENTER.buildDays + 10, world)
    expect(linkStatus(s.network, home)).toBe('online')
    expect(s.network.derived.onlineHomes).toEqual([home.id])
    // Ein Rechenzentrum nur mit Heiminternet zählt für die Kapazität
    expect(s.network.derived.dataCenterCapacity).toBe(dataCenterLevel(1).capacity)
    expect(s.messages.map((m) => m.key)).toContain('homeDone')
  })
})

describe('Rechenzentrum-Stufen', () => {
  it('Ausbau kostet Geld und Zeit und erhöht Kapazität und Wartung', () => {
    const net0 = townNetwork()
    const dc = net0.dc
    let s = net0.s
    expect(quoteDataCenterUpgrade(s.network, dc.id)).toEqual({ ok: false, reason: 'stillBuilding' })
    s = advanceDays(s, DATA_CENTER.buildDays + 10, world)
    const maintenance = maintenanceCost(s.network)
    const q = ok(quoteDataCenterUpgrade(s.network, dc.id))
    expect(q).toMatchObject({ level: 2, cost: dataCenterLevel(2).cost })
    const money = s.money
    s = ok(upgradeDataCenter(s, dc.id)).state
    expect(money - s.money).toBe(q.cost)
    expect(quoteDataCenterUpgrade(s.network, dc.id)).toEqual({ ok: false, reason: 'upgradeRunning' })
    expect(s.network.derived.dataCenterCapacity).toBe(dataCenterLevel(1).capacity) // alte Stufe läuft weiter
    s = advanceDays(s, q.buildDays, world)
    expect(s.network.dataCenters[0]!.level).toBe(2)
    expect(s.network.derived.dataCenterCapacity).toBe(dataCenterLevel(2).capacity)
    expect(maintenanceCost(s.network)).toBeGreaterThan(maintenance)
  })

  it('höchstens Stufe 5', () => {
    const { s, dc } = townNetwork()
    const maxed = {
      ...s,
      network: {
        ...s.network,
        dataCenters: s.network.dataCenters.map((d) => ({
          ...d,
          buildDaysLeft: 0,
          level: MAX_DATA_CENTER_LEVEL,
        })),
      },
    }
    expect(quoteDataCenterUpgrade(maxed.network, dc.id)).toEqual({ ok: false, reason: 'maxLevel' })
  })
})

describe('Heiminternet-Tarife', () => {
  it('prüft Name, Preise und Geschwindigkeit', () => {
    expect(validateHomeTariff(START_HOME_TARIFF)).toEqual([])
    expect(validateHomeTariff({ ...START_HOME_TARIFF, speedMbit: 33 })).toContain('speedInvalid')
    expect(validateHomeTariff({ ...START_HOME_TARIFF, routerFee: -1 })).toContain('feeInvalid')
    expect(validateHomeTariff({ ...START_HOME_TARIFF, name: ' ' })).toContain('nameEmpty')
    const r = ok(
      createHomeTariff(createInitialState(1), { ...START_HOME_TARIFF, name: 'Giga', price: 39.999 }),
    )
    expect(r.state.home.tariffs.at(-1)).toMatchObject({ name: 'Giga', price: 40, status: 'active' })
  })

  it('Marktpreis steigt mit Geschwindigkeit, Telefon und TV', () => {
    const base = { speedMbit: 16, phone: false, tv: false }
    expect(homeMarketValue({ ...base, speedMbit: 100 })).toBeGreaterThan(homeMarketValue(base))
    expect(homeMarketValue({ ...base, tv: true })).toBeGreaterThan(homeMarketValue(base))
    expect(homeMarketValue(base, 1.2)).toBeGreaterThan(homeMarketValue(base))
  })

  it('schnelle Tarife sind nur buchbar, wo die Leitung reicht', () => {
    const offer = homeOfferFor([tariff(1), tariff(2, { speedMbit: 100 })], HOME_TECH.dsl.speedMbit)
    expect([...offer.shares.keys()]).toEqual([1])
    expect(homeOfferFor([tariff(2, { speedMbit: 100 })], HOME_TECH.dsl.speedMbit).adoption).toBe(0)
  })

  it('Kombi-Rabatt senkt den Preis für Haushalte mit eigenem Mobilfunktarif', () => {
    expect(comboShareOf(0, 1000)).toBe(0)
    expect(comboShareOf(500, 1000)).toBeCloseTo(0.75)
    const t = tariff(1, { comboDiscount: 10 })
    expect(effectiveHomePrice(t, 0.5)).toBeCloseTo(effectiveHomePrice(t, 0) - 5)
    expect(homeAttraction(t, 1, 0.5)).toBeGreaterThan(homeAttraction(t, 1, 0))
  })
})

describe('Heiminternet-Kunden und Einnahmen', () => {
  it('Kunden wachsen, Einnahmen inkl. Einrichtung und Leitungsmiete landen im Monatsbericht', () => {
    let { s } = townNetwork()
    s = advanceDays(s, 31 + 28 + 31 + 30 + 31, world) // bis 1. Juni
    const customers = totalHomeCustomers(s.home)
    expect(customers).toBeGreaterThan(households * 0.1)
    expect(customers).toBeLessThan(households * 0.5)
    const may = s.reports.at(-1)!
    expect(may.month).toBe(5)
    expect(may.ledger.homeTariffs).toBeGreaterThan(customers * 20)
    // Schätzung = Monatseinnahmen beim heutigen Kundenstand (Grundgebühr + Router − Kombi)
    expect(estimatedHomeRevenue(s.home)).toBeGreaterThan(customers * 25)
    expect(estimatedHomeRevenue(s.home)).toBeLessThan(customers * 30)
    expect(may.ledger.lineRental).toBeLessThan(-customers * HOME_TECH.dsl.lineCostPerCustomer * 0.8)
    expect(may.homeCustomers.total).toBe(Math.round(totalHomeCustomers(s.home)))
    expect(may.homeCustomers.satisfaction).toBeGreaterThan(0.4)
    expect(s.home.cities[town.id]!.satisfaction.speed).toBe(HOME_TECH.dsl.quality)
  })

  it('ohne Anbindung kündigen die Kunden', () => {
    let { s } = townNetwork()
    s = advanceDays(s, 120, world)
    expect(totalHomeCustomers(s.home)).toBeGreaterThan(100)
    s = { ...s, network: recomputeNetwork({ ...s.network, cables: [] }, world) }
    s = advanceDays(s, 120, world)
    expect(totalHomeCustomers(s.home)).toBe(0)
  })

  it('Mobilfunk und Heiminternet teilen sich die Kapazität der Rechenzentren', () => {
    let s: GameState = { ...createInitialState(1), money: 50_000_000 }
    const dc = ok(buildDataCenter(s, { lat: 52.4, lon: 9.75 }))
    s = dc.state
    const node = ok(buildNode(s, { lat: 52.38, lon: 9.74 }))
    s = node.state
    s = ok(buildCable(s, { kind: 'node', id: node.id }, { kind: 'dataCenter', id: dc.id })).state
    for (const [dLat, dLon] of [
      [0, 0],
      [0.05, 0],
      [-0.05, 0],
      [0, 0.07],
      [0, -0.07],
      [0.04, 0.05],
    ]) {
      const m = ok(buildMast(s, { lat: big.lat + dLat!, lon: big.lon + dLon! }))
      s = ok(buildCable(m.state, { kind: 'mast', id: m.id }, { kind: 'node', id: node.id })).state
    }
    const home = ok(buildHome(s, world, big.id, 'dsl', 1))
    s = ok(buildCable(home.state, { kind: 'home', id: home.id }, { kind: 'dataCenter', id: dc.id })).state
    s = advanceDays({ ...s, network: recomputeNetwork(s.network, world) }, 300, world)
    const total = totalMobileCustomers(s.mobile) + totalHomeCustomers(s.home)
    const cap = s.network.derived.dataCenterCapacity
    expect(totalHomeCustomers(s.home)).toBeGreaterThan(1_000)
    expect(totalMobileCustomers(s.mobile)).toBeGreaterThan(1_000)
    expect(total).toBeGreaterThan(cap * 0.95)
    expect(total).toBeLessThan(cap * 1.1)
    expect(s.home.cities[big.id]!.satisfaction.congestion).toBeLessThan(1)
  })
})
