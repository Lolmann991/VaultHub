import { describe, expect, it } from 'vitest'
import {
  abroadBlocker,
  advanceAbroad,
  abroadCountries,
  abroadQuote,
  startAbroad,
  toggleAbroadPause,
} from '../abroad'
import { advanceAutoUpgrade, setUpgradeSettings, upgradeBacklog } from '../automation'
import { ABROAD, AUTO_UPGRADE } from '../data/automation'
import { MASTS } from '../data/network'
import type { City } from '../geo'
import { onlineHomeAreas } from '../home/demand'
import { buildCable, buildDataCenter, buildMast, buildNode, MAST_UPGRADE_COST_SHARE } from '../network/build'
import { managedCities } from '../network/managed'
import { recomputeNetwork } from '../network/topology'
import { regionSupply } from '../regions'
import { createInitialState, type GameState } from '../state'
import { refreshTech } from '../techState'
import { advanceDays } from '../tick'
import type { GameWorld } from '../world'

const hannover: City = { id: 1, name: 'Hannover', state: 'DE-NI', lat: 52.37, lon: 9.73, population: 500_000 }
const paris: City = { id: 10, name: 'Paris', state: 'FR', lat: 48.86, lon: 2.35, population: 2_000_000 }
const lyon: City = { id: 11, name: 'Lyon', state: 'FR', lat: 45.76, lon: 4.84, population: 500_000 }
const dorf: City = { id: 12, name: 'Village', state: 'FR', lat: 46.5, lon: 2.5, population: 20_000 }
const lima: City = { id: 20, name: 'Lima', state: 'PE', lat: -12.05, lon: -77.04, population: 1_000_000 }
const world: GameWorld = { cities: [hannover, paris, lyon, dorf, lima] }

function ok<T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> {
  if (!r.ok) throw new Error(JSON.stringify(r))
  return r as Extract<T, { ok: true }>
}

function start(): GameState {
  const s = createInitialState(1)
  return { ...s, network: recomputeNetwork(s.network, world) }
}

/** Phase Welt, Automatik und 4G erforscht, viel Geld */
function late(s = start(), done = ['mobile3g', 'mobile4g', 'vdsl', 'autoUpgrade', 'autoAbroad']): GameState {
  const t: GameState = {
    ...s,
    money: 500_000_000,
    regions: { phase: 'welt', unlockedDay: { niedersachsen: 0, deutschland: 0, europa: 0, welt: 0 } },
    research: { ...s.research, done },
  }
  return refreshTech(t, world)
}

describe('Auslandsausbau', () => {
  it('erst mit Forschung und ab Europa, nie für Deutschland', () => {
    const s = start()
    expect(startAbroad(s, world, 'FR')).toEqual({ ok: false, error: 'locked' })
    const w = late()
    expect(w.network.tech.features).toEqual(['autoUpgrade', 'autoAbroad'])
    expect(startAbroad(w, world, 'DE')).toEqual({ ok: false, error: 'homeCountry' })
    expect(startAbroad(w, world, 'XX')).toEqual({ ok: false, error: 'noCities' })
    const list = abroadCountries(w, world)
    expect(list.map((c) => c.iso).sort()).toEqual(['FR', 'PE'])
    expect(list.find((c) => c.iso === 'FR')!.population).toBe(2_520_000)
  })

  it('ab Europa: nur Länder der freigeschalteten Region, in Deutschland gesperrt', () => {
    const w = late()
    const eu = refreshTech({ ...w, regions: { ...w.regions, phase: 'europa' } }, world)
    expect(ABROAD.unlockPhase).toBe('europa')
    expect(abroadCountries(eu, world).map((c) => c.iso)).toEqual(['FR'])
    expect(startAbroad(eu, world, 'FR').ok).toBe(true)
    expect(startAbroad(eu, world, 'PE')).toEqual({ ok: false, error: 'region' })
    const de = refreshTech({ ...eu, regions: { ...eu.regions, phase: 'deutschland' } }, world)
    expect(startAbroad(de, world, 'FR')).toEqual({ ok: false, error: 'locked' })
  })

  it('Angebot: Kosten nach Technik, günstiger in ärmeren Ländern, Rate = Kosten / Monate', () => {
    const w = late()
    const fr = ok(abroadQuote(w, world, 'FR')).quote
    expect(fr.generation).toBe('4G')
    expect(fr.homeTech).toBe('vdsl')
    expect(fr.monthlyFee * (fr.totalDays / (365 / 12))).toBeCloseTo(fr.totalCost, -2)
    const dsl = ok(abroadQuote(w, world, 'FR', 'dsl')).quote
    expect(dsl.totalCost).toBeLessThan(fr.totalCost)
    expect(abroadQuote(w, world, 'FR', 'fiber')).toEqual({ ok: false, error: 'needsResearch' })
    // Peru: halbe Einwohnerzahl von Paris+Lyon, aber geringere Kaufkraft → deutlich billiger je Einwohner
    const pe = ok(abroadQuote(w, world, 'PE')).quote
    expect(pe.totalCost / pe.population).toBeLessThan(fr.totalCost / fr.population)
    expect(fr.revenue).toBeGreaterThan(0)
  })

  it('größte Städte zuerst, Abdeckung steigt, fertig nach der Bauzeit; Raten im Monatsbericht', () => {
    let s = ok(startAbroad(late(), world, 'FR')).state
    const country = s.network.abroad[0]!
    expect(abroadBlocker(s, world, 'FR')).toBe('active')
    expect(s.messages.at(-1)!.key).toBe('abroadStarted')

    // Hälfte der Bauzeit: Paris (79 % der Einwohner) teilweise, Lyon noch nicht
    s = advanceDays(s, Math.round(country.totalDays / 2), world)
    const half = s.network.derived
    expect(half.cityCoverage[paris.id]).toBeGreaterThan(0.5)
    expect(half.cityCoverage[lyon.id] ?? 0).toBe(0)
    expect(half.cityGeneration[paris.id]).toBe('4G')
    expect(half.managedHomes[paris.id]!.technology).toBe('vdsl')
    expect(onlineHomeAreas(s.network).get(paris.id)!.id).toBe(-paris.id)
    // Kunden in Paris über Mobilfunk und Heiminternet
    expect(Object.values(s.mobile.customers[paris.id] ?? {}).reduce((a, b) => a + b, 0)).toBeGreaterThan(0)
    expect(Object.values(s.home.customers[paris.id] ?? {}).reduce((a, b) => a + b, 0)).toBeGreaterThan(0)
    // Raten werden zum Monatsende gebucht
    const abroadCost = s.reports.reduce((sum, r) => sum + (r.ledger.abroad ?? 0), 0)
    expect(abroadCost).toBeLessThan(0)
    expect(-abroadCost).toBeGreaterThan(country.monthlyFee * (s.reports.length - 1) * 0.9)

    s = advanceDays(s, country.totalDays, world)
    const done = s.network.abroad[0]!
    expect(done.progress).toBe(1)
    expect(done.doneDay).not.toBeNull()
    expect(s.messages.some((m) => m.key === 'abroadDone')).toBe(true)
    for (const c of [paris, lyon, dorf])
      expect(s.network.derived.cityCoverage[c.id]).toBeCloseTo(ABROAD.mobileCoverage)
    const supply = regionSupply(s, world)
    expect(supply.supplied).toBeGreaterThan(2_520_000 * 0.85)
    expect(abroadBlocker(s, world, 'PE')).toBeNull()
  })

  it('Pause: kein Fortschritt, keine Rate, nur Betrieb des fertigen Teils', () => {
    let s = ok(startAbroad(late(), world, 'PE')).state
    s = advanceDays(s, 20, world)
    s = ok(toggleAbroadPause(s, 'PE')).state
    const before = s.network.abroad[0]!
    const due = s.automation.abroadDue
    for (let i = 0; i < 5; i++) s = advanceAbroad(s, world)
    const after = s.network.abroad[0]!
    expect(after.progress).toBe(before.progress)
    const perDay = (before.operatingFee * before.progress) / (365 / 12)
    expect(s.automation.abroadDue - due).toBeCloseTo(perDay * 5, 3)
    s = ok(toggleAbroadPause(s, 'PE')).state
    s = advanceDays(s, 5, world)
    expect(s.network.abroad[0]!.progress).toBeGreaterThan(after.progress)
  })

  it('managedCities verteilt den Fortschritt über die Einwohner', () => {
    const cities = [paris, lyon, dorf]
    expect(managedCities(cities, 0)).toEqual([])
    const part = managedCities(cities, 0.9)
    expect(part.map((m) => m.city.id)).toEqual([paris.id, lyon.id])
    expect(part[0]!.share).toBe(1)
    expect(part[1]!.share).toBeCloseTo((0.9 * 2_520_000 - 2_000_000) / 500_000)
    expect(managedCities(cities, 1).every((m) => m.share === 1)).toBe(true)
  })
})

/** Zwei 2G-Masten mit Knoten und Rechenzentrum in Hannover, fertig gebaut */
function withMasts(s: GameState): GameState {
  const dc = ok(buildDataCenter(s, { lat: 52.4, lon: 9.75 }))
  const node = ok(buildNode(dc.state, { lat: 52.38, lon: 9.74 }))
  const a = ok(buildMast(node.state, { lat: hannover.lat, lon: hannover.lon }))
  const b = ok(buildMast(a.state, { lat: hannover.lat + 0.05, lon: hannover.lon }))
  let t = ok(buildCable(b.state, { kind: 'mast', id: a.id }, { kind: 'node', id: node.id })).state
  t = ok(buildCable(t, { kind: 'mast', id: b.id }, { kind: 'node', id: node.id })).state
  t = ok(buildCable(t, { kind: 'node', id: node.id }, { kind: 'dataCenter', id: dc.id })).state
  return advanceDays(t, 40, world)
}

describe('Upgrade-Automatik', () => {
  it('nur mit Forschung, Budget aus der Liste', () => {
    const s = start()
    expect(setUpgradeSettings(s, { budget: 250_000 })).toBeNull()
    const w = late()
    expect(setUpgradeSettings(w, { budget: 123 })).toBeNull()
    expect(setUpgradeSettings(w, { budget: 250_000 })!.automation.upgrade.budget).toBe(250_000)
  })

  it('rüstet Masten im Rahmen des Budgets auf, ohne Einzelmeldung; Monatsübersicht und Gebühr', () => {
    let s = withMasts(late())
    const cost = Math.round(MASTS['4G'].cost * MAST_UPGRADE_COST_SHARE)
    s = setUpgradeSettings(s, { budget: AUTO_UPGRADE.budgets[1], mastTarget: '4G', homeTarget: null })!
    expect(upgradeBacklog(s)).toMatchObject({ masts: 2, homes: 0, cost: 2 * cost })

    const money = s.money
    s = advanceAutoUpgrade(s, world)
    // Budget 100 000 € reicht nur für einen Mast (77 000 €)
    expect(s.network.masts.filter((m) => m.upgrade).length).toBe(1)
    expect(s.network.masts.find((m) => m.upgrade)!.upgrade!.auto).toBe(true)
    expect(money - s.money).toBe(cost)
    expect(s.automation.upgradedMasts).toBe(1)

    // Zum Monatsende: Zusammenfassung statt Einzelmeldung, Gebühr gebucht, Budget wieder frei
    const firstOfNext = 31 - (s.day % 31) // grob; wir laufen einfach über den nächsten Monatswechsel
    s = advanceDays(s, firstOfNext + 31, world)
    expect(s.messages.some((m) => m.key === 'mastUpgradeDone')).toBe(false)
    expect(s.messages.some((m) => m.key === 'autoUpgradeMonth')).toBe(true)
    expect(s.reports.some((r) => (r.ledger.automation ?? 0) < 0)).toBe(true)
    expect(s.network.masts.every((m) => m.generation === '4G' || m.upgrade)).toBe(true)
  })

  it('hält die Rücklage ein und rüstet nicht über das Ziel hinaus', () => {
    let s = withMasts(late())
    s = setUpgradeSettings(s, { budget: AUTO_UPGRADE.budgets.at(-1)!, mastTarget: '3G', homeTarget: null })!
    const poor = { ...s, money: AUTO_UPGRADE.reserve + 10 }
    expect(advanceAutoUpgrade(poor, world).network.masts.some((m) => m.upgrade)).toBe(false)
    s = advanceAutoUpgrade(s, world)
    expect(s.network.masts.every((m) => m.upgrade?.generation === '3G')).toBe(true)
  })
})
