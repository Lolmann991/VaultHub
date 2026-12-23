import { describe, expect, it } from 'vitest'
import { remainingBudget } from '../banking/subsidies'
import { AUCTION, EVENT_SETTINGS } from '../data/events'
import { MARKETING } from '../data/marketing'
import { MASTS } from '../data/network'
import { PARTNERS_BY_ID } from '../data/partners'
import { SATELLITES } from '../data/satellites'
import { advanceEvents, applyEvent, placeBid } from '../events'
import type { City } from '../geo'
import { activeCampaigns, campaignBoosts, campaignCost, campaignFactor, startCampaign } from '../marketing'
import { buildCable, buildDataCenter, buildMast, buildNode, quoteCable } from '../network/build'
import { maintenanceCost } from '../network/economy'
import { buildSatellite, satelliteSurface } from '../network/satellites'
import { techOf } from '../network/tech'
import { recomputeNetwork } from '../network/topology'
import { cancelPartner, cancelQuote, partnerFees, signPartner } from '../partners'
import { createInitialState, type GameState } from '../state'
import { refreshTech } from '../techState'
import { advanceDays } from '../tick'
import { worldWithGrowth, type GameWorld } from '../world'

const hannover: City = { id: 1, name: 'Hannover', state: 'DE-NI', lat: 52.37, lon: 9.73, population: 500_000 }
const dorf: City = { id: 2, name: 'Dorf', state: 'DE-NI', lat: 52.9, lon: 8.6, population: 12_000 }
const muenchen: City = {
  id: 3,
  name: 'München',
  state: 'DE-BY',
  lat: 48.14,
  lon: 11.58,
  population: 1_500_000,
}
const insel: City = { id: 4, name: 'Insel', state: 'IS', lat: 64.1, lon: -21.9, population: 30_000 }
const world: GameWorld = { cities: [hannover, dorf, muenchen, insel] }

function ok<T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> {
  if (!r.ok) throw new Error(JSON.stringify(r))
  return r as Extract<T, { ok: true }>
}

function must<T>(x: T | null): T {
  if (x === null) throw new Error('null')
  return x
}

function start(seed = 1): GameState {
  const s = createInitialState(seed)
  return { ...s, network: recomputeNetwork(s.network, world) }
}

/** Mast mit Knoten und Rechenzentrum in Hannover, fertig gebaut */
function withNetwork(s: GameState): GameState {
  const dc = ok(buildDataCenter(s, { lat: 52.4, lon: 9.75 }))
  const node = ok(buildNode(dc.state, { lat: 52.38, lon: 9.74 }))
  const mast = ok(buildMast(node.state, { lat: hannover.lat, lon: hannover.lon }))
  let t = ok(buildCable(mast.state, { kind: 'mast', id: mast.id }, { kind: 'node', id: node.id })).state
  t = ok(buildCable(t, { kind: 'node', id: node.id }, { kind: 'dataCenter', id: dc.id })).state
  return advanceDays(t, 40, world)
}

describe('Partnerfirmen', () => {
  it('Vertrag senkt Kosten und Bauzeit, Plätze und Phase sind begrenzt', () => {
    let s = start()
    const a = { kind: 'mast' as const, id: 0 }
    const mast = ok(buildMast(s, { lat: 52.4, lon: 9.7 }))
    const node = ok(buildNode(mast.state, { lat: 52.5, lon: 9.9 }))
    s = node.state
    const before = ok(quoteCable(s.network, { ...a, id: mast.id }, { kind: 'node', id: node.id })).quote
    s = ok(signPartner(s, world, 'tiefbauPro')).state
    expect(s.network.tech.costs.cable).toBeCloseTo(0.8)
    const after = ok(quoteCable(s.network, { ...a, id: mast.id }, { kind: 'node', id: node.id })).quote
    expect(Math.abs(after.cost - before.cost * 0.8)).toBeLessThanOrEqual(1)
    expect(after.buildDays).toBeLessThanOrEqual(before.buildDays)

    expect(signPartner(s, world, 'tiefbauPro')).toEqual({ ok: false, error: 'active' })
    expect(signPartner(s, world, 'glasNetz')).toEqual({ ok: false, error: 'phase' }) // erst ab Deutschland
    expect(signPartner(s, world, 'orbitalLaunch')).toEqual({ ok: false, error: 'phase' })
    s = ok(signPartner(s, world, 'funkTech')).state
    const days = ok(buildMast(s, { lat: 52.4, lon: 9.7 })).state.network.masts.at(-1)!.buildDaysLeft
    expect(days).toBe(Math.round(MASTS['2G'].buildDays * 0.7))
    expect(signPartner(s, world, 'dataCenterAg')).toEqual({ ok: false, error: 'noSlot' }) // 2 Plätze am Anfang
  })

  it('Monatsgebühr anteilig ab Unterschrift, Ablöse bei früher Kündigung', () => {
    let s = advanceDays(start(), 10, world) // 11. Januar
    s = ok(signPartner(s, world, 'funkTech')).state
    s = advanceDays(s, 21, world) // 1. Februar: Monatsabschluss
    const fee = PARTNERS_BY_ID.funkTech!.monthlyFee
    expect(s.reports.at(-1)!.ledger.partners).toBe(-Math.round((fee * 21) / 31))
    expect(partnerFees({ ...s, day: s.day + 28 })).toBe(fee) // voller Februar
    const q = cancelQuote(s, 'funkTech')!
    expect(q.monthsLeft).toBe(6) // 21 Tage von 6 Monaten gelaufen
    expect(q.penalty).toBe(6 * fee)
    const money = s.money
    s = ok(cancelPartner(s, world, 'funkTech')).state
    expect(s.money).toBe(money - q.penalty - q.feeThisMonth)
    expect(s.network.tech.times.mast).toBe(1)
  })
})

describe('Marketing', () => {
  it('Kosten nach Einwohnern, Nachfrage-Bonus im Gebiet, Image steigt', () => {
    let s = start()
    expect(campaignCost(s, world, 'tv', 'DE-NI', 4)).toBeGreaterThan(
      campaignCost(s, world, 'online', 'DE-NI', 4),
    )
    expect(startCampaign(s, world, 'tv', 'DE-BY', 4)).toEqual({ ok: false, error: 'area' }) // Bayern noch gesperrt
    expect(startCampaign(s, world, 'tv', 'DE-NI', 3)).toEqual({ ok: false, error: 'duration' })
    const cost = campaignCost(s, world, 'poster', 'DE-NI', 4)
    const r = ok(startCampaign(s, world, 'poster', 'DE-NI', 4))
    s = r.state
    expect(s.money).toBe(createInitialState(1).money - cost)
    expect(s.ledger.marketing).toBe(-cost)
    const boosts = campaignBoosts(s)
    expect(campaignFactor(boosts, hannover)).toBeGreaterThan(1)
    expect(campaignFactor(boosts, muenchen)).toBe(1)
    const image = s.image
    s = advanceDays(s, 7, world)
    expect(s.image).toBeGreaterThan(image)
    s = advanceDays(s, 28, world)
    expect(activeCampaigns(s)).toEqual([])
    expect(s.messages.some((m) => m.key === 'campaignEnded')).toBe(true)
  })

  it('höchstens drei Kampagnen gleichzeitig, Werbeagentur macht sie billiger', () => {
    let s = start()
    for (let i = 0; i < MARKETING.maxActive; i++) s = ok(startCampaign(s, world, 'online', 'DE-NI', 2)).state
    expect(startCampaign(s, world, 'online', 'DE-NI', 2)).toEqual({ ok: false, error: 'maxActive' })
    const cheap = ok(signPartner(start(), world, 'werbeWerk')).state
    expect(campaignCost(cheap, world, 'tv', 'DE-NI', 4)).toBe(
      Math.round(campaignCost(start(), world, 'tv', 'DE-NI', 4) * 0.75),
    )
  })
})

describe('Satelliten', () => {
  it('brauchen Forschung, versorgen nach dem Start Städte ohne Masten, Masten haben Vorrang', () => {
    let s = withNetwork({ ...start(), money: 1e9 })
    expect(buildSatellite(s, { lat: 64, lon: -20 }, 'sat1')).toEqual({ ok: false, reason: 'needsResearch' })
    s = refreshTech({ ...s, research: { ...s.research, done: ['rocket'] } }, world)
    const r = ok(buildSatellite(s, { lat: 64, lon: -20 }, 'sat1'))
    s = r.state
    expect(s.network.derived.onlineSatellites).toEqual([])
    s = advanceDays(s, SATELLITES.sat1.buildDays, world)
    expect(s.network.derived.onlineSatellites).toEqual([r.id])
    expect(s.messages.some((m) => m.key === 'satelliteLaunched')).toBe(true)
    // Insel: 30 000 Einwohner, Satellit versorgt bis 20 000 × 3 = 60 000 → ganz
    expect(s.network.derived.cityCoverage[insel.id]).toBeCloseTo(1)
    expect(s.network.derived.cityCapacity[insel.id]).toBeCloseTo(10_000)
    expect(s.network.derived.cityGeneration[insel.id]).toBe('3G')
    expect(s.network.derived.satelliteSurface).toBeGreaterThan(0.01)
    expect(maintenanceCost(s.network)).toBeGreaterThanOrEqual(SATELLITES.sat1.maintenance)

    // Satellit über Hannover: Hannover hat schon einen Mast, die Kapazität (60 000 Einwohner) teilen sich
    // Dorf und München nach ihren unversorgten Einwohnern
    const mastCapacity = s.network.derived.cityCapacity[hannover.id]
    s = ok(buildSatellite(s, { lat: 52.6, lon: 9.5 }, 'sat1')).state
    s = advanceDays(s, SATELLITES.sat1.buildDays, world)
    const d = s.network.derived
    expect(d.cityCoverage[hannover.id]).toBe(1)
    expect(d.cityCapacity[hannover.id]).toBe(mastCapacity)
    const share = (SATELLITES.sat1.capacity * 3) / (dorf.population + muenchen.population)
    expect(d.cityCoverage[dorf.id]).toBeCloseTo(share)
    expect(d.cityCoverage[muenchen.id]).toBeCloseTo(share)
  })

  it('ohne Rechenzentrum keine Bodenstation', () => {
    let s = refreshTech(
      { ...start(), money: 1e9, research: { ...start().research, done: ['rocket'] } },
      world,
    )
    s = ok(buildSatellite(s, { lat: 64, lon: -20 }, 'sat1')).state
    s = advanceDays(s, SATELLITES.sat1.buildDays, world)
    expect(s.network.derived.onlineSatellites).toEqual([])
    expect(s.network.derived.cityCoverage[insel.id]).toBeUndefined()
  })

  it('Flächenabdeckung der Erdkugel', () => {
    expect(satelliteSurface([])).toBe(0)
    const one = satelliteSurface([{ id: 1, lat: 0, lon: 0, model: 'sat2', buildDaysLeft: 0 }])
    // Kugelkappe mit 2200 km Radius: (1 − cos(2200 / 6371)) / 2 ≈ 2,95 % der Erdoberfläche
    expect(one).toBeCloseTo(0.0295, 2)
  })
})

describe('Ereignisse', () => {
  it('sind reproduzierbar (gleicher Seed, gleiche Ereignisse) und kommen nicht zu früh', () => {
    const run = (seed: number) => advanceDays({ ...start(seed), money: 1e9 }, 720, world).events.history
    const a = run(3)
    expect(a.length).toBeGreaterThan(5)
    expect(run(3)).toEqual(a)
    expect(run(4)).not.toEqual(a)
    expect(a[0]!.day).toBeGreaterThanOrEqual(EVENT_SETTINGS.firstDay)
    for (let i = 1; i < a.length; i++) {
      if (a[i]!.type === 'auctionResult' || a[i - 1]!.type === 'auctionResult') continue
      expect(a[i]!.day - a[i - 1]!.day).toBeGreaterThanOrEqual(EVENT_SETTINGS.minGapDays)
    }
  })

  it('Neubaugebiet: Stadt wächst, die Welt der Logik wächst mit', () => {
    const s = must(applyEvent(start(), world, 'cityGrowth'))
    const id = Number(Object.keys(s.events.growth)[0])
    const grown = worldWithGrowth(world, s.events.growth).cities.find((c) => c.id === id)!
    const base = world.cities.find((c) => c.id === id)!
    expect(grown.population).toBeGreaterThan(base.population)
    expect(base.population).toBeGreaterThanOrEqual(EVENT_SETTINGS.cityGrowth.minPopulation)
    expect(s.events.history.at(-1)!.type).toBe('cityGrowth')
    expect(s.messages.at(-1)!.key).toBe('events.cityGrowth')
    // Bayern ist in Phase Niedersachsen nicht spielbar
    expect(id).not.toBe(muenchen.id)
  })

  it('Preiskampf senkt den Marktpreis, Strompreise erhöhen die Wartung auf Zeit', () => {
    let s = withNetwork(start())
    s = must(applyEvent(s, world, 'priceWar'))
    expect(s.market.priceIndex.DE).toBeLessThan(1)
    const base = maintenanceCost(s.network)
    s = must(applyEvent(s, world, 'energyPrices'))
    expect(maintenanceCost(s.network)).toBe(Math.round(base * EVENT_SETTINGS.energyPrices.factor))
    s = advanceEvents({ ...s, day: s.day + EVENT_SETTINGS.energyPrices.days }, world)
    expect(s.events.modifiers).toEqual([])
    expect(maintenanceCost(s.network)).toBe(base)
  })

  it('Sonderprogramm füllt den Fördertopf', () => {
    const s = start()
    const before = remainingBudget(s.finance, 'broadband')
    const after = must(applyEvent(s, world, 'subsidyProgram'))
    expect(remainingBudget(after.finance, 'broadband')).toBe(before + EVENT_SETTINGS.subsidyProgram.broadband)
  })

  it('5G braucht die Frequenzlizenz aus der Auktion', () => {
    const tech = techOf(['mobile3g', 'mobile4g', 'mobile5g'])
    expect(tech.mastGenerations).not.toContain('5G')
    expect(tech.missingLicenses).toEqual(['5G'])
    expect(techOf(['mobile3g', 'mobile4g', 'mobile5g'], { licenses: ['5G'] }).mastGenerations).toContain('5G')

    let s = refreshTech(
      {
        ...start(),
        money: 1e8,
        research: { ...start().research, done: ['mobile3g', 'mobile4g', 'mobile5g'] },
      },
      world,
    )
    expect(buildMast(s, { lat: 52, lon: 9 }, '5G')).toEqual({ ok: false, reason: 'needsLicense' })
    s = advanceEvents({ ...s, day: 1 }, world)
    expect(s.events.auction).toMatchObject({ announcedDay: 1, bid: null })
    expect(placeBid(s, 2)).not.toBeNull()
    s = placeBid(s, 2)!
    s = advanceEvents({ ...s, day: s.events.auction!.deadlineDay }, world)
    const result = s.events.history.at(-1)!
    expect(result.type).toBe('auctionResult')
    if (result.params.result === 'won') {
      expect(s.events.licenses).toEqual(['5G'])
      expect(s.ledger.licenses).toBe(-AUCTION.bids[2]!.amount)
      expect(ok(buildMast(s, { lat: 52, lon: 9 }, '5G')).state.network.masts.at(-1)!.generation).toBe('5G')
    } else {
      expect(s.events.nextAuctionDay).toBe(s.day + AUCTION.retryDays)
    }
  })

  it('ohne Gebot keine Lizenz, nächste Auktion später', () => {
    let s = refreshTech(
      { ...start(), research: { ...start().research, done: ['mobile3g', 'mobile4g'] } },
      world,
    )
    s = advanceEvents({ ...s, day: 5 }, world)
    s = advanceEvents({ ...s, day: 5 + AUCTION.biddingDays }, world)
    expect(s.events.history.at(-1)!.params.result).toBe('skipped')
    expect(s.events.auction).toBeNull()
    expect(s.events.licenses).toEqual([])
    expect(s.events.nextAuctionDay).toBe(5 + AUCTION.biddingDays + AUCTION.retryDays)
  })
})
