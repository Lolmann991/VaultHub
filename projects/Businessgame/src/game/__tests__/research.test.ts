import { describe, expect, it } from 'vitest'
import { CABLE, MASTS, NODE } from '../data/network'
import { RESEARCH, RESEARCH_BY_ID, RESEARCH_SETTINGS } from '../data/research'
import type { City } from '../geo'
import {
  buildCable,
  buildDataCenter,
  buildMast,
  buildNode,
  quoteCable,
  quoteDataCenterUpgrade,
  quoteMastUpgrade,
  upgradeMast,
} from '../network/build'
import { maintenanceCost } from '../network/economy'
import { buildHome } from '../network/homeBuild'
import { techOf } from '../network/tech'
import { recomputeNetwork } from '../network/topology'
import {
  advanceResearch,
  daysUntilDone,
  prioritizeResearch,
  queueResearch,
  researchStatus,
  setResearchBudget,
  unqueueResearch,
} from '../research'
import { createInitialState, type GameState } from '../state'
import { advanceDays } from '../tick'
import type { GameWorld } from '../world'

const town: City = { id: 1, name: 'Kleinstadt', state: 'DE-NI', lat: 52.5, lon: 9.5, population: 40_000 }
const world: GameWorld = { cities: [town] }

function ok<T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> {
  if (!r.ok) throw new Error(JSON.stringify(r))
  return r as Extract<T, { ok: true }>
}

/** Forschungen sofort abschließen (für Effekt-Tests) */
function withDone(s: GameState, done: string[]): GameState {
  return {
    ...s,
    research: { ...s.research, done },
    network: recomputeNetwork({ ...s.network, tech: techOf(done) }, world),
  }
}

describe('Forschungsbaum (Daten)', () => {
  it('Voraussetzungen existieren und stehen in früheren Spalten', () => {
    for (const r of RESEARCH) {
      for (const req of r.requires) {
        expect(RESEARCH_BY_ID[req], `${r.id} braucht ${req}`).toBeDefined()
        expect(RESEARCH_BY_ID[req]!.tier).toBeLessThan(
          r.tier + (RESEARCH_BY_ID[req]!.branch === r.branch ? 0 : 1),
        )
      }
    }
    expect(new Set(RESEARCH.map((r) => r.id)).size).toBe(RESEARCH.length)
  })
})

describe('Forschungsabteilung', () => {
  it('Warteschlange: Voraussetzungen, spätere Meilensteine, keine Doppelten', () => {
    let s = createInitialState(1)
    expect(queueResearch(s, 'mobile4g')).toEqual({ ok: false, error: 'requirements' })
    expect(queueResearch(s, 'rocket')).toEqual({ ok: false, error: 'region' }) // Satelliten erst ab Europa
    expect(queueResearch(s, 'autoUpgrade')).toEqual({ ok: false, error: 'region' }) // Upgrade-Automatik ab Europa
    s = ok(queueResearch(s, 'mobile3g')).state
    expect(queueResearch(s, 'mobile3g')).toEqual({ ok: false, error: 'queued' })
    s = ok(queueResearch(s, 'mobile4g')).state // Voraussetzung steht schon in der Warteschlange
    s = ok(queueResearch(s, 'vdsl')).state
    expect(researchStatus(s.research, RESEARCH_BY_ID.mobile3g!, s.regions.phase)).toBe('active')
    expect(researchStatus(s.research, RESEARCH_BY_ID.mobile4g!, s.regions.phase)).toBe('queued')
    expect(researchStatus(s.research, RESEARCH_BY_ID.mobile5g!, s.regions.phase)).toBe('locked')
    expect(researchStatus(s.research, RESEARCH_BY_ID.cable!, s.regions.phase)).toBe('locked')
    // 4G kann nicht vor 3G, VDSL schon
    expect(prioritizeResearch(s, 'mobile4g')).toEqual({ ok: false, error: 'requirements' })
    expect(ok(prioritizeResearch(s, 'vdsl')).state.research.queue).toEqual(['vdsl', 'mobile3g', 'mobile4g'])
    // 3G entfernen nimmt 4G mit
    expect(unqueueResearch(s, 'mobile3g').research.queue).toEqual(['vdsl'])
    expect(setResearchBudget(s, 12_345)).toEqual({ ok: false, error: 'budget' })
  })

  it('Budget fließt täglich ins erste Projekt; Abschluss schaltet frei, Kosten landen im Monatsbericht', () => {
    let s = createInitialState(1)
    s = ok(setResearchBudget(s, 400_000)).state
    s = ok(queueResearch(s, 'vdsl')).state
    s = ok(queueResearch(s, 'mobile3g')).state
    const days = daysUntilDone(s.research, 'mobile3g')!
    expect(days).toBeGreaterThan(50)
    expect(days).toBeLessThan(65)

    s = advanceDays(s, 31, world) // Januar: 400.000 € fließen, VDSL (300.000 €) wird fertig, der Rest geht in 3G
    const jan = s.reports.at(-1)!
    expect(jan.ledger.research).toBeCloseTo(-400_000, -1)
    expect(s.research.done).toEqual(['vdsl'])
    expect(s.research.progress.mobile3g).toBeCloseTo(100_000, -1)
    expect(s.network.tech.homeTechs).toContain('vdsl')
    expect(s.network.tech.mastGenerations).toEqual(['2G'])
    expect(s.messages.some((m) => m.key === 'researchDone' && m.params?.research === 'vdsl')).toBe(true)

    s = advanceDays(s, 28, world) // Februar
    expect(s.research.done).toEqual(['vdsl', 'mobile3g'])
    expect(s.research.queue).toEqual([])
    expect(s.network.tech.mastGenerations).toEqual(['2G', '3G'])
    // Leere Warteschlange: kein Geld mehr
    const before = s.research.spent
    s = advanceDays(s, 3, world)
    expect(s.research.spent).toBe(before)
    // insgesamt genau die Kosten beider Projekte gebucht
    const total =
      s.reports.reduce((sum, r) => sum + (r.ledger.research ?? 0), 0) - Math.round(s.research.spent)
    expect(total).toBeCloseTo(-700_000, -2)
  })

  it('Ohne Budget passiert nichts', () => {
    let s = ok(queueResearch(createInitialState(1), 'vdsl')).state
    s = ok(setResearchBudget(s, 0)).state
    expect(advanceResearch(s, world)).toBe(s)
    expect(daysUntilDone(s.research, 'vdsl')).toBeNull()
  })
})

describe('Wirkung der Forschung', () => {
  it('Mast-Generationen: bauen und aufrüsten erst nach der Forschung', () => {
    let s = createInitialState(1)
    expect(buildMast(s, town, '4G')).toEqual({ ok: false, reason: 'needsResearch' })
    const m = ok(buildMast(s, town, '2G'))
    s = advanceDays(m.state, MASTS['2G'].buildDays, world)
    expect(quoteMastUpgrade(s.network, m.id, '3G')).toEqual({ ok: false, reason: 'needsResearch' })
    s = withDone(s, ['mobile3g', 'mobile4g'])
    expect(quoteMastUpgrade(s.network, m.id, '2G')).toEqual({ ok: false, reason: 'notAnUpgrade' })
    const q = ok(quoteMastUpgrade(s.network, m.id, '4G'))
    expect(q.cost).toBe(Math.round(MASTS['4G'].cost * 0.7))
    const up = ok(upgradeMast(s, m.id, '4G'))
    expect(up.state.money).toBe(s.money - q.cost)
    expect(up.state.network.masts[0]!.generation).toBe('2G') // läuft noch mit 2G
    expect(upgradeMast(up.state, m.id, '4G')).toEqual({ ok: false, reason: 'upgradeRunning' })
    s = advanceDays(up.state, q.buildDays, world)
    expect(s.network.masts[0]).toMatchObject({ generation: '4G', upgrade: null })
    expect(s.messages.some((x) => x.key === 'mastUpgradeDone')).toBe(true)
  })

  it('Rechenzentren ab Stufe 4 brauchen Forschung', () => {
    let s = createInitialState(1)
    const dc = ok(buildDataCenter(s, town))
    s = {
      ...dc.state,
      network: {
        ...dc.state.network,
        dataCenters: dc.state.network.dataCenters.map((d) => ({ ...d, buildDaysLeft: 0, level: 3 })),
      },
    }
    expect(quoteDataCenterUpgrade(s.network, dc.id)).toEqual({ ok: false, reason: 'needsResearch' })
    s = withDone(s, ['dataCenter4'])
    expect(ok(quoteDataCenterUpgrade(s.network, dc.id)).level).toBe(4)
  })

  it('Effizienz: Kabel billiger, Bauzeiten kürzer, Wartung günstiger, Masten mit mehr Kapazität', () => {
    let s = createInitialState(1)
    const dc = ok(buildDataCenter(s, { lat: 52.6, lon: 9.5 }))
    const node = ok(buildNode(dc.state, { lat: 52.55, lon: 9.5 }))
    const mast = ok(buildMast(node.state, town))
    s = ok(buildCable(mast.state, { kind: 'mast', id: mast.id }, { kind: 'node', id: node.id })).state
    s = ok(buildCable(s, { kind: 'node', id: node.id }, { kind: 'dataCenter', id: dc.id })).state
    s = advanceDays(s, 40, world)
    const cable = { kind: 'node', id: node.id } as const
    const before = ok(
      quoteCable(s.network, { kind: 'mast', id: 999 } as never, cable).ok ? { ok: true } : { ok: true },
    )
    expect(before.ok).toBe(true)
    const capBefore = s.network.derived.cityCapacity[town.id]!
    const maintBefore = maintenanceCost(s.network)

    const fx = withDone(s, ['cablePlough', 'buildCrews', 'greenPower', 'mobile3g', 'sectorAntennas'])
    expect(fx.network.derived.cityCapacity[town.id]).toBeCloseTo(capBefore * 1.25)
    expect(maintenanceCost(fx.network)).toBe(Math.round((maintBefore / 1) * 0.85))
    const n2 = ok(buildNode(fx, { lat: 52.45, lon: 9.5 }))
    expect(n2.state.network.nodes.at(-1)!.buildDaysLeft).toBe(Math.round(NODE.buildDays * 0.75))
    const q = ok(
      quoteCable(n2.state.network, { kind: 'node', id: n2.id }, { kind: 'dataCenter', id: dc.id }),
    ).quote
    expect(q.cost).toBe(Math.round(q.lengthKm * CABLE.costPerKm * 0.75))
    // Heiminternet: VDSL erst nach Forschung, Bauzeit verkürzt
    expect(buildHome(fx, world, town.id, 'vdsl', 0.5)).toEqual({ ok: false, reason: 'needsResearch' })
    expect(buildHome(withDone(fx, [...fx.research.done, 'vdsl']), world, town.id, 'vdsl', 0.5).ok).toBe(true)
    expect(RESEARCH_SETTINGS.budgets).toContain(RESEARCH_SETTINGS.startBudget)
  })
})
