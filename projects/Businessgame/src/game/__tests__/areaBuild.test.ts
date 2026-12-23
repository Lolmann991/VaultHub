import { describe, expect, it } from 'vitest'
import { NODE } from '../data/network'
import type { City } from '../geo'
import { buildArea, planArea, type AreaSettings } from '../network/areaBuild'
import { buildCable, buildDataCenter, buildMast, buildNode } from '../network/build'
import { recomputeNetwork } from '../network/topology'
import { createInitialState, type GameState } from '../state'
import { refreshTech } from '../techState'
import { advanceDays } from '../tick'
import type { GameWorld } from '../world'

/** Zehn Dörfer in einer Reihe östlich von Hannover, je 20 km auseinander, dazu eine Stadt außerhalb der Region */
const villages: City[] = Array.from({ length: 10 }, (_, i) => ({
  id: i + 1,
  name: `Dorf ${i + 1}`,
  state: 'DE-NI',
  lat: 52.4,
  lon: 9.7 + i * 0.3,
  population: 10_000 + i * 1_000,
}))
const outside: City = { id: 50, name: 'Hamburg', state: 'DE-HH', lat: 52.4, lon: 10.0, population: 1_000_000 }
const world: GameWorld = { cities: [...villages, outside] }
const center = { lat: 52.4, lon: 11.05 }
const mobileOnly: AreaSettings = { radiusKm: 200, generation: '2G', home: null, upgrade: true }

function ok<T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> {
  if (!r.ok) throw new Error(JSON.stringify(r))
  return r as Extract<T, { ok: true }>
}

function start(money = 50_000_000, done: string[] = []): GameState {
  const s = createInitialState(1)
  const t = { ...s, money, research: { ...s.research, done } }
  return refreshTech({ ...t, network: recomputeNetwork(t.network, world) }, world)
}

describe('Flächenbau', () => {
  it('ein Mast je Stadt im Kreis, nur in freigeschalteten Regionen', () => {
    const plan = planArea(start(), world, center, mobileOnly)
    expect(plan.cityCount).toBe(10)
    expect(plan.masts.map((m) => m.cityId).sort((a, b) => a - b)).toEqual(villages.map((v) => v.id))
    expect(plan.masts.some((m) => m.cityId === outside.id)).toBe(false)
  })

  it('Knoten mit höchstens 6 Anschlüssen, jeder Mast genau einmal, neues Rechenzentrum', () => {
    const plan = planArea(start(), world, center, mobileOnly)
    expect(plan.nodes).toHaveLength(2)
    for (const n of plan.nodes) expect(n.leaves.length).toBeLessThanOrEqual(NODE.maxLinks)
    expect(plan.nodes.flatMap((n) => n.leaves).sort((a, b) => a - b)).toEqual(plan.leaves.map((_, i) => i))
    expect(plan.dataCenters.filter((d) => d.id === undefined)).toHaveLength(1)
    expect(plan.cables).toBe(10 + 2)
    expect(plan.cost.total).toBeGreaterThan(plan.cost.masts)
  })

  it('bauen: alles verbunden und nach der Bauzeit online, Geld = Planpreis', () => {
    const s0 = start()
    const plan = planArea(s0, world, center, mobileOnly)
    const r = ok(buildArea(s0, world, center, mobileOnly))
    expect(r.mastIds).toHaveLength(10)
    expect(s0.money - r.state.money).toBeCloseTo(plan.cost.total, 0)
    expect(r.state.network.nodes).toHaveLength(2)
    expect(r.state.network.dataCenters).toHaveLength(1)
    const later = advanceDays(r.state, 120, world)
    expect(later.network.derived.onlineMasts.sort((a, b) => a - b)).toEqual(
      [...r.mastIds].sort((a, b) => a - b),
    )
    // Zweiter Durchgang: nichts mehr zu tun
    expect(buildArea(later, world, center, mobileOnly)).toEqual({ ok: false, reason: 'nothingToBuild' })
  })

  it('vorhandener Mast wird nicht doppelt gebaut, aber angeschlossen', () => {
    const s = ok(buildMast(start(), villages[0]!, '2G')).state
    const plan = planArea(s, world, center, mobileOnly)
    expect(plan.masts).toHaveLength(9)
    expect(plan.leaves.filter((l) => l.kind === 'mast')).toHaveLength(10)
  })

  it('nicht genug Geld: nichts wird gebaut', () => {
    expect(buildArea(start(100_000), world, center, mobileOnly)).toEqual({ ok: false, reason: 'noMoney' })
  })

  it('verteilt auf das weniger ausgelastete Rechenzentrum', () => {
    // Zwei Rechenzentren an beiden Enden; das westliche hat schon viele Masten
    let s = start()
    const west = ok(buildDataCenter(s, villages[0]!))
    s = west.state
    const east = ok(buildDataCenter(s, villages[9]!))
    s = east.state
    for (let k = 0; k < 4; k++) {
      const node = ok(buildNode(s, { lat: 52.6, lon: 9.7 + k * 0.01 }))
      s = ok(buildCable(node.state, { kind: 'node', id: node.id }, { kind: 'dataCenter', id: west.id })).state
      for (let m = 0; m < NODE.maxLinks; m++) {
        const mast = ok(buildMast(s, { lat: 52.6 + m * 0.001, lon: 9.7 + k * 0.01 }, '2G'))
        s = ok(buildCable(mast.state, { kind: 'mast', id: mast.id }, { kind: 'node', id: node.id })).state
      }
    }
    const plan = planArea(
      s,
      world,
      { lat: 52.4, lon: 10.4 },
      { radiusKm: 40, generation: '2G', home: null, upgrade: true },
    )
    const targets = plan.nodes.map((n) => n.dataCenterId)
    expect(targets.length).toBeGreaterThan(0)
    expect(targets.every((id) => id === east.id)).toBe(true)
    expect(plan.dataCenters.every((d) => d.id !== undefined)).toBe(true)
  })

  it('Heiminternet-Voreinstellung: braucht die Forschung, baut dann alle Orte mit', () => {
    const fiber: AreaSettings = {
      radiusKm: 200,
      generation: null,
      home: { technology: 'fiber', degree: 1 },
      upgrade: true,
    }
    expect(planArea(start(), world, center, fiber).homes).toHaveLength(0)
    const s = start(500_000_000, ['vdsl', 'cable', 'fiber'])
    const r = ok(buildArea(s, world, center, fiber))
    expect(r.homes).toHaveLength(10)
    expect(r.state.network.homes.every((h) => h.technology === 'fiber' && h.degree === 1)).toBe(true)
    // Ortsnetze hängen an Knoten mit höchstens 6 Anschlüssen
    const perNode = new Map<number, number>()
    for (const c of r.state.network.cables)
      if (c.to.kind === 'node') perNode.set(c.to.id, (perNode.get(c.to.id) ?? 0) + 1)
    expect([...perNode.values()].every((n) => n <= NODE.maxLinks)).toBe(true)
    expect(r.state.network.cables.filter((c) => c.from.kind === 'home')).toHaveLength(10)
  })

  it('rüstet vorhandene Masten im Kreis auf (2G → 4G), nie ab', () => {
    const s0 = ok(buildArea(start(500_000_000, ['mobile3g', 'mobile4g']), world, center, mobileOnly)).state
    const built = advanceDays(s0, 120, world)
    const to4g: AreaSettings = { ...mobileOnly, generation: '4G' }
    const plan = planArea(built, world, center, to4g)
    expect(plan.masts).toHaveLength(0)
    expect(plan.mastUpgrades).toHaveLength(10)
    expect(plan.mastUpgrades.every((u) => u.from === '2G')).toBe(true)
    const r = ok(buildArea(built, world, center, to4g))
    expect(built.money - r.state.money).toBeCloseTo(plan.cost.total, 0)
    expect(r.state.network.masts.every((m) => m.upgrade?.generation === '4G')).toBe(true)
    const done = advanceDays(r.state, 200, world)
    expect(done.network.masts.every((m) => m.generation === '4G')).toBe(true)
    // 3G ist für 4G-Masten kein Upgrade; ohne „aufrüsten“ passiert nichts
    expect(planArea(done, world, center, { ...mobileOnly, generation: '3G' }).mastUpgrades).toHaveLength(0)
    expect(planArea(built, world, center, { ...to4g, upgrade: false }).mastUpgrades).toHaveLength(0)
  })

  it('Ortsnetz-Upgrade behält den höheren Ausbaugrad und stuft die Technik nie ab', () => {
    const s = start(500_000_000, ['vdsl', 'cable', 'fiber'])
    const full = advanceDays(
      ok(
        buildArea(s, world, center, {
          radiusKm: 200,
          generation: null,
          home: { technology: 'vdsl', degree: 1 },
          upgrade: true,
        }),
      ).state,
      400,
      world,
    )
    const toFiber = planArea(full, world, center, {
      radiusKm: 200,
      generation: null,
      home: { technology: 'fiber', degree: 0.5 },
      upgrade: true,
    })
    expect(toFiber.homes).toHaveLength(10)
    expect(toFiber.homes.every((h) => h.upgrade && h.technology === 'fiber' && h.degree === 1)).toBe(true)
    const noDowngrade = planArea(full, world, center, {
      radiusKm: 200,
      generation: null,
      home: { technology: 'dsl', degree: 1 },
      upgrade: true,
    })
    expect(noDowngrade.homes).toHaveLength(0)
    const off = planArea(full, world, center, {
      radiusKm: 200,
      generation: null,
      home: { technology: 'fiber', degree: 1 },
      upgrade: false,
    })
    expect(off.homes).toHaveLength(0)
  })
})
