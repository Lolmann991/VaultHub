import { describe, expect, it } from 'vitest'
import { BALANCING } from '../data/balancing'
import { CABLE, DATA_CENTER, MASTS, NODE } from '../data/network'
import { START_TARIFF } from '../data/tariffs'
import { totalMobileCustomers } from '../mobile/demand'
import type { City } from '../geo'
import { buildCable, buildDataCenter, buildMast, buildNode, demolish, quoteCable } from '../network/build'
import { cityRadiusKm, coverCity } from '../network/coverage'
import { maintenanceCost } from '../network/economy'
import { computeTopology } from '../network/topology'
import type { EntityRef } from '../network/types'
import { createInitialState, type GameState } from '../state'
import { advanceDays } from '../tick'
import type { GameWorld } from '../world'

const hannover: City = { id: 1, name: 'Hannover', state: 'DE-NI', lat: 52.37, lon: 9.73, population: 500_000 }
const dorf: City = { id: 2, name: 'Dorf', state: 'DE-NI', lat: 53.5, lon: 8.0, population: 10_000 }
const world: GameWorld = { cities: [hannover, dorf] }

function ok(r: ReturnType<typeof buildMast>): { state: GameState; id: number } {
  if (!r.ok) throw new Error(`Bau fehlgeschlagen: ${r.reason}`)
  return r
}

/** Baut Rechenzentrum, Knoten und Mast bei Hannover und verbindet alles. */
function hannoverNetwork() {
  let s = createInitialState(1)
  const dc = ok(buildDataCenter(s, { lat: 52.4, lon: 9.8 }))
  s = dc.state
  const node = ok(buildNode(s, { lat: 52.38, lon: 9.75 }))
  s = node.state
  const mast = ok(buildMast(s, { lat: 52.37, lon: 9.73 }))
  s = mast.state
  const refs = {
    dc: { kind: 'dataCenter', id: dc.id } as EntityRef,
    node: { kind: 'node', id: node.id } as EntityRef,
    mast: { kind: 'mast', id: mast.id } as EntityRef,
  }
  s = ok(buildCable(s, refs.mast, refs.node)).state
  s = ok(buildCable(s, refs.dc, refs.node)).state // Reihenfolge egal
  return { s, refs }
}

describe('Bauen', () => {
  it('zieht die Baukosten ab und bucht sie unter „Bau“', () => {
    const r = ok(buildMast(createInitialState(1), { lat: 52, lon: 9 }))
    expect(r.state.money).toBe(BALANCING.startMoney - MASTS['2G'].cost)
    expect(r.state.ledger.construction).toBe(-MASTS['2G'].cost)
    expect(r.state.network.masts[0]).toMatchObject({
      id: 1,
      generation: '2G',
      buildDaysLeft: MASTS['2G'].buildDays,
    })
  })

  it('verweigert den Bau ohne genug Geld', () => {
    const r = buildDataCenter({ ...createInitialState(1), money: 1_000 }, { lat: 52, lon: 9 })
    expect(r).toEqual({ ok: false, reason: 'noMoney' })
  })

  it('verweigert noch nicht erforschte Mast-Generationen', () => {
    expect(buildMast(createInitialState(1), { lat: 52, lon: 9 }, '5G')).toEqual({
      ok: false,
      reason: 'needsResearch',
    })
  })
})

describe('Kabel', () => {
  it('berechnet Länge, Kosten und Bauzeit', () => {
    const { s, refs } = hannoverNetwork()
    const cable = s.network.cables.find((c) => c.to.kind === 'dataCenter')!
    expect(cable.from).toEqual(refs.node)
    expect(cable.lengthKm).toBeGreaterThan(2)
    expect(cable.lengthKm).toBeLessThan(5)
    expect(cable.buildDaysLeft).toBe(CABLE.baseDays + Math.ceil(cable.lengthKm / CABLE.kmPerDay))
  })

  it('erlaubt nur Mast→Knoten und Knoten→Rechenzentrum', () => {
    const { s, refs } = hannoverNetwork()
    expect(quoteCable(s.network, refs.mast, refs.dc)).toEqual({ ok: false, reason: 'invalidCable' })
    expect(quoteCable(s.network, refs.mast, refs.mast)).toEqual({ ok: false, reason: 'invalidCable' })
  })

  it('erlaubt pro Mast nur eine Verbindung', () => {
    let { s } = hannoverNetwork()
    const node2 = ok(buildNode(s, { lat: 52.3, lon: 9.7 }))
    s = node2.state
    const r = quoteCable(s.network, { kind: 'mast', id: 3 }, { kind: 'node', id: node2.id })
    expect(r).toEqual({ ok: false, reason: 'mastHasUplink' })
  })

  it('begrenzt die Masten pro Knoten', () => {
    const net0 = hannoverNetwork()
    const refs = net0.refs
    let s = net0.s
    for (let i = 1; i < NODE.maxLinks; i++) {
      const m = ok(buildMast(s, { lat: 52.3 + i * 0.01, lon: 9.7 }))
      s = ok(buildCable(m.state, { kind: 'mast', id: m.id }, refs.node)).state
    }
    const extra = ok(buildMast(s, { lat: 52.2, lon: 9.7 }))
    expect(quoteCable(extra.state.network, { kind: 'mast', id: extra.id }, refs.node)).toEqual({
      ok: false,
      reason: 'nodeFull',
    })
  })
})

describe('Topologie und Abdeckung', () => {
  it('Mast ist erst online, wenn alles fertig gebaut ist', () => {
    const { s } = hannoverNetwork()
    expect(computeTopology(s.network).onlineMasts.size).toBe(0)
    const later = advanceDays(s, DATA_CENTER.buildDays, world)
    expect(later.network.derived.onlineMasts).toEqual([3])
    expect(later.messages.filter((m) => m.key === 'buildDone')).toHaveLength(3)
  })

  it('ein Mast im Zentrum versorgt eine Großstadt größtenteils, ein ferner Mast gar nicht', () => {
    const center = coverCity(hannover, [
      { id: 1, lat: 52.37, lon: 9.73, generation: '2G', buildDaysLeft: 0, upgrade: null },
    ])
    expect(cityRadiusKm(hannover.population)).toBeGreaterThan(MASTS['2G'].radiusKm - 3)
    expect(center.fraction).toBeGreaterThan(0.9)
    const far = coverCity(hannover, [
      { id: 1, lat: 53.5, lon: 9.73, generation: '2G', buildDaysLeft: 0, upgrade: null },
    ])
    expect(far.fraction).toBe(0)
  })

  it('zählt erreichbare Einwohner ohne Doppelzählung', () => {
    let { s } = hannoverNetwork()
    s = advanceDays(s, DATA_CENTER.buildDays, world)
    const single = s.network.derived.reachablePopulation
    expect(single).toBeGreaterThan(400_000)
    expect(single).toBeLessThanOrEqual(hannover.population)
  })

  it('Abriss nimmt den Mast offline und entfernt seine Kabel', () => {
    const net0 = hannoverNetwork()
    const refs = net0.refs
    let s = net0.s
    s = advanceDays(s, DATA_CENTER.buildDays, world)
    s = demolish(s, refs.mast, world)
    expect(s.network.masts).toHaveLength(0)
    expect(s.network.cables).toHaveLength(1)
    expect(s.network.derived.reachablePopulation).toBe(0)
  })
})

describe('Kunden und Einnahmen', () => {
  it('Kunden wachsen bis etwas über die Mast-Kapazität, dann bremst die Überlastung', () => {
    let { s } = hannoverNetwork()
    s = advanceDays(s, DATA_CENTER.buildDays + 200, world)
    // Nachfrage (500.000 × rund 25 %) ist viel größer als ein 2G-Mast schafft
    const n = totalMobileCustomers(s.mobile)
    expect(n).toBeGreaterThan(MASTS['2G'].capacity)
    expect(n).toBeLessThan(MASTS['2G'].capacity * 1.15)
    const city = Object.values(s.mobile.cities)[0]!
    expect(city.utilization).toBeGreaterThan(1)
    expect(city.satisfaction.congestion).toBeLessThan(0.9)
  })

  it('bucht Tarif-Einnahmen und Wartung im Monatsbericht', () => {
    let { s } = hannoverNetwork()
    s = advanceDays(s, 31 + 28 + 31 + 30, world) // bis 1. Mai
    const april = s.reports.at(-1)!
    expect(april.month).toBe(4)
    expect(april.ledger.mobileTariffs).toBeGreaterThan(MASTS['2G'].capacity * START_TARIFF.price * 0.9)
    expect(april.ledger.maintenance).toBe(-maintenanceCost(s.network))
  })

  it('Kunden kündigen, wenn der Mast wegfällt', () => {
    const net0 = hannoverNetwork()
    const refs = net0.refs
    let s = net0.s
    s = advanceDays(s, DATA_CENTER.buildDays + 60, world)
    const before = totalMobileCustomers(s.mobile)
    s = advanceDays(demolish(s, refs.mast, world), 90, world)
    expect(before).toBeGreaterThan(0)
    expect(totalMobileCustomers(s.mobile)).toBe(0)
  })

  it('ist deterministisch', () => {
    const run = () => advanceDays(hannoverNetwork().s, 200, world)
    expect(run()).toEqual(run())
  })
})

describe('linkStatus', () => {
  it('meldet das erste fehlende Glied der Kette', async () => {
    const { linkStatus } = await import('../network/topology')
    let s = createInitialState(1)
    const m = ok(buildMast(s, { lat: 52.37, lon: 9.73 }))
    s = m.state
    const mast: EntityRef = { kind: 'mast', id: m.id }
    expect(linkStatus(s.network, mast)).toBe('building')
    s = advanceDays(s, MASTS['2G'].buildDays, world)
    expect(linkStatus(s.network, mast)).toBe('noCable')
    const n = ok(buildNode(s, { lat: 52.38, lon: 9.75 }))
    s = ok(buildCable(n.state, mast, { kind: 'node', id: n.id })).state
    expect(linkStatus(s.network, mast)).toBe('cableBuilding')
    s = advanceDays(s, 10, world)
    expect(linkStatus(s.network, mast)).toBe('nodeNoUplink')
    expect(linkStatus(s.network, { kind: 'node', id: n.id })).toBe('nodeNoUplink')
  })
})
