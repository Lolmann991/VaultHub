/// <reference types="node" />
/**
 * Balancing-Simulation: Ein einfacher Bot spielt mit den echten Weltdaten ein ganzes Spiel bis zum Sieg
 * (oder bis zum Zeitlimit) und schreibt jährliche Kennzahlen. Läuft nicht mit den normalen Tests:
 * `npm run sim` (Ausgabe in der Konsole, Verlauf als JSON in SIM_OUT, falls gesetzt).
 *
 * Der Bot nutzt nur die öffentlichen Spielfunktionen (wie die Oberfläche) und plant einmal im Monat.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { it } from 'vitest'
import { countryOf } from '../game/market'
import { abroadCountries, abroadQuote, abroadUnlocked, startAbroad } from '../game/abroad'
import { ABROAD } from '../game/data/automation'
import { hasFeature, setUpgradeSettings } from '../game/automation'
import { creditLine, takeLoan } from '../game/banking/loans'
import { dayToDate } from '../game/calendar'
import { AUTO_UPGRADE } from '../game/data/automation'
import { AUCTION } from '../game/data/events'
import { HOME_TECH } from '../game/data/home'
import { LOANS } from '../game/data/finance'
import { MASTS, NODE, type MastGeneration } from '../game/data/network'
import { REGION_PHASES, isCityUnlocked } from '../game/data/regions'
import { RESEARCH_SETTINGS } from '../game/data/research'
import { EQUITY, INVESTORS } from '../game/data/equity'
import {
  acceptInvestor,
  capitalIncrease,
  companyValue,
  goPublic,
  investorQuote,
  ipoQuote,
  increaseQuote,
  ownShare,
} from '../game/equity'
import { placeBid } from '../game/events'
import { ledgerTotals } from '../game/finance'
import { distanceKm, type City } from '../game/geo'
import { homeMarketValue } from '../game/home/pricing'
import { createHomeTariff } from '../game/home/tariffs'
import { totalHomeCustomers } from '../game/home/demand'
import { marketValue } from '../game/mobile/pricing'
import { createTariff } from '../game/mobile/tariffs'
import { totalMobileCustomers } from '../game/mobile/demand'
import { buildCable, buildDataCenter, buildMast, buildNode, upgradeDataCenter } from '../game/network/build'
import { cityRadiusKm } from '../game/network/coverage'
import { buildHome } from '../game/network/homeBuild'
import { buildSatellite } from '../game/network/satellites'
import { mastCapacity } from '../game/network/tech'
import { recomputeNetwork } from '../game/network/topology'
import { queueResearch, researchStatus, setResearchBudget } from '../game/research'
import { RESEARCH } from '../game/data/research'
import { regionSupply } from '../game/regions'
import { createInitialState, type GameState } from '../game/state'
import { advanceDay } from '../game/tick'
import { gameStats, victoryProgress } from '../game/victory'
import type { GameWorld } from '../game/world'

/** Ausgabe direkt auf stdout (Vitest zeigt console.log erfolgreicher Tests nicht immer) */
const log = (...a: unknown[]) => process.stdout.write(a.map(String).join(' ') + '\n')

const MAX_YEARS = Number(process.env.SIM_YEARS ?? 60)
const SEED = Number(process.env.SIM_SEED ?? 7)
/** Erwartete Mobilfunkkunden je Einwohner (für die Mast-Kapazität) */
const CAPACITY_PER_PERSON = 0.4
const RESEARCH_ORDER = [
  'vdsl',
  'mobile3g',
  'dataCenter4',
  'sectorAntennas',
  'cablePlough',
  'buildCrews',
  'mobile4g',
  'cable',
  'dataCenter5',
  'massiveMimo',
  'greenPower',
  'autoUpgrade',
  'autoAbroad',
  'rocket',
  'satellite2',
  'fiber',
  'mobile5g',
]

// ---------------------------------------------------------------- Weltdaten

type Row = [number, string, string, number, number, number]
function loadWorld(): Record<(typeof REGION_PHASES)[number], City[]> {
  const read = (f: string) =>
    JSON.parse(readFileSync(new URL(`../../public/geo/${f}`, import.meta.url), 'utf8'))
  const de = read('cities-de.json') as City[]
  const rows = (f: string) =>
    (read(f) as Row[]).map(([id, name, state, lat, lon, population]) => ({
      id,
      name,
      state,
      lat,
      lon,
      population,
    }))
  const eu = rows('cities-eu.json')
  const world = rows('cities-world.json')
  return { niedersachsen: de, deutschland: de, europa: [...de, ...eu], welt: [...de, ...eu, ...world] }
}

// ---------------------------------------------------------------- Bot

interface CityPlan {
  /** Knoten der Stadt mit Zahl der Anschlüsse */
  nodes: { id: number; links: number }[]
  masts: number
  /** Gebaute Mast-Kapazität (Kunden) */
  capacity: number
  covered: boolean
  home: boolean
  dataCenter: number
}

class Bot {
  plans = new Map<number, CityPlan>()
  dataCenters: { id: number; lat: number; lon: number }[] = []
  actions = 0
  /** Fibonacci-Gitter für Satelliten (jedes Modell füllt es einmal ganz) */
  satPoints: { lat: number; lon: number }[] = []

  constructor(private worlds: ReturnType<typeof loadWorld>) {}

  world(s: GameState): GameWorld {
    return { cities: this.worlds[s.regions.phase], loadedPhase: s.regions.phase }
  }

  bestGeneration(s: GameState): MastGeneration {
    // 5G hat zu wenig Reichweite für die Fläche: für Abdeckung reicht 4G
    const gens = s.network.tech.mastGenerations.filter((g) => g !== '5G')
    return gens.at(-1) ?? '2G'
  }

  month(s0: GameState): GameState {
    let s = s0
    s = this.research(s)
    s = this.tariffs(s)
    s = this.finance(s)
    s = this.auction(s)
    if (hasFeature(s, 'autoUpgrade') && s.automation.upgrade.budget === 0) {
      s = setUpgradeSettings(s, { budget: AUTO_UPGRADE.budgets.at(-1)! }) ?? s
    }
    s = this.dataCenterCapacity(s)
    s = this.buildCities(s)
    if (abroadUnlocked(s)) s = this.abroad(s)
    if (s.regions.phase === 'welt') {
      s = this.satellites(s)
    } else if (s.regions.phase === 'europa' && s.money > 80_000_000) {
      s = this.satellites(s)
    }
    return { ...s, network: recomputeNetwork(s.network, this.world(s)) }
  }

  research(s: GameState): GameState {
    const income = s.reports.at(-1)?.income ?? 0
    const want = income * 0.05
    const budget = [...RESEARCH_SETTINGS.budgets].reverse().find((b) => b <= want) ?? 25_000
    let next = s.research.budget !== budget ? ((r) => (r.ok ? r.state : s))(setResearchBudget(s, budget)) : s
    if (next.research.queue.length > 0) return next
    for (const id of RESEARCH_ORDER) {
      const spec = RESEARCH.find((r) => r.id === id)!
      if (researchStatus(next.research, spec, next.regions.phase) !== 'available') continue
      const r = queueResearch(next, id)
      if (r.ok) {
        next = r.state
        this.actions++
        break
      }
    }
    return next
  }

  tariffs(s: GameState): GameState {
    let next = s
    const gen = s.network.tech.mastGenerations.at(-1)!
    if (!s.mobile.tariffs.some((t) => t.status === 'active' && t.maxGeneration === gen)) {
      const spec = {
        name: `Smart ${gen}`,
        kind: 'contract' as const,
        price: 0,
        dataGb: gen === '2G' ? 1 : gen === '3G' ? 5 : 20,
        minutes: 'flat' as const,
        sms: 'flat' as const,
        maxGeneration: gen,
        termMonths: 24 as const,
      }
      spec.price = Math.round(marketValue(spec, gen) * 0.95 * 100) / 100 - 0.01
      const r = createTariff(next, spec)
      if (r.ok) {
        next = r.state
        this.actions++
      }
    }
    const tech = s.network.tech.homeTechs.at(-1)!
    const speed = HOME_TECH[tech].speedMbit
    if (!s.home.tariffs.some((t) => t.status === 'active' && t.speedMbit === speed)) {
      const spec = {
        name: `Home ${speed}`,
        price: 0,
        speedMbit: speed,
        phone: true,
        tv: speed >= 100,
        termMonths: 24 as const,
        setupFee: 49.99,
        routerFee: 4.99,
        comboDiscount: 5,
      }
      spec.price = Math.round(homeMarketValue(spec) * 0.9) - 0.01
      const r = createHomeTariff(next, spec)
      if (r.ok) {
        next = r.state
        this.actions++
      }
    }
    return next
  }

  finance(s: GameState): GameState {
    let next = s
    // Investoren und Börse, sobald möglich (der Bot will schnell wachsen)
    for (const inv of INVESTORS) {
      if (investorQuote(next, inv.id).ok) {
        const r = acceptInvestor(next, inv.id)
        if (r.ok) {
          next = r.state
          this.actions++
        }
      }
    }
    for (const stake of [...EQUITY.ipoStakes].reverse()) {
      if (ipoQuote(next, stake).ok) {
        const r = goPublic(next, stake)
        if (r.ok) {
          next = r.state
          this.actions++
          break
        }
      }
    }
    if (next.equity.listed && increaseQuote(next, 0.1).ok && next.money < 50_000_000) {
      const r = capitalIncrease(next, 0.1)
      if (r.ok) next = r.state
    }
    // Kredit, solange es etwas zu bauen gibt und der Rahmen reicht
    const line = creditLine(next)
    const operating = next.reports.at(-1) ? next.reports.at(-1)!.income - next.reports.at(-1)!.expenses : 0
    if (next.finance.loans.length < LOANS.maxLoans && operating > -100_000) {
      const amount = [...LOANS.amounts].reverse().find((a) => a <= line.available)
      if (amount && amount >= 250_000) {
        const r = takeLoan(next, amount, 120)
        if (r.ok) {
          next = r.state
          this.actions++
        }
      }
    }
    return next
  }

  auction(s: GameState): GameState {
    const a = s.events.auction
    if (!a || a.bid !== null) return s
    const idx = [...AUCTION.bids.keys()].reverse().find((i) => AUCTION.bids[i]!.amount < s.money * 0.5)
    return idx === undefined ? s : (placeBid(s, idx) ?? s)
  }

  /** Rechenzentren ausbauen, wenn die Ports knapp werden */
  dataCenterCapacity(s: GameState): GameState {
    let next = s
    const customers = totalMobileCustomers(s.mobile) + totalHomeCustomers(s.home)
    const cap = s.network.derived.dataCenterCapacity
    if (cap > 0 && customers < cap * 0.75) return s
    const maxLevel = s.network.tech.maxDataCenterLevel
    let added = 0
    for (const dc of [...next.network.dataCenters].sort((a, b) => a.level - b.level)) {
      if (added > cap * 0.5 + 100_000) break
      if (dc.level >= maxLevel || dc.buildDaysLeft > 0 || dc.upgradeDaysLeft > 0) continue
      const r = upgradeDataCenter(next, dc.id)
      if (r.ok) {
        next = r.state
        this.actions++
        added += 100_000
      }
    }
    return next
  }

  /** Nächstes Rechenzentrum in Reichweite, sonst ein neues in der Stadt */
  dataCenterFor(s: GameState, city: City): { state: GameState; id: number } | null {
    const near = this.dataCenters.map((d) => ({ d, km: distanceKm(d, city) })).sort((a, b) => a.km - b.km)[0]
    if (near && near.km < 120) return { state: s, id: near.d.id }
    const r = buildDataCenter(s, { lat: city.lat + 0.01, lon: city.lon + 0.01 })
    if (!r.ok) return null
    this.actions++
    this.dataCenters.push({ id: r.id, lat: city.lat + 0.01, lon: city.lon + 0.01 })
    return { state: r.state, id: r.id }
  }

  /** Freier Anschluss an einem Knoten der Stadt (neuer Knoten, falls alle voll) */
  linkFor(s: GameState, city: City, plan: CityPlan): { state: GameState; node: number } | null {
    const free = plan.nodes.find((n) => n.links < NODE.maxLinks)
    if (free) {
      free.links++
      return { state: s, node: free.id }
    }
    const node = buildNode(s, { lat: city.lat - 0.005, lon: city.lon - 0.005 })
    if (!node.ok) return null
    const dc = this.dataCenterFor(node.state, city)
    if (!dc) return null
    const cable = buildCable(dc.state, { kind: 'node', id: node.id }, { kind: 'dataCenter', id: dc.id })
    if (!cable.ok) return null
    this.actions += 2
    plan.nodes.push({ id: node.id, links: 1 })
    plan.dataCenter = dc.id
    return { state: cable.state, node: node.id }
  }

  addMast(s: GameState, city: City, plan: CityPlan, at: { lat: number; lon: number }, gen: MastGeneration) {
    const mast = buildMast(s, at, gen)
    if (!mast.ok) return null
    const link = this.linkFor(mast.state, city, plan)
    if (!link) return null
    const cable = buildCable(link.state, { kind: 'mast', id: mast.id }, { kind: 'node', id: link.node })
    if (!cable.ok) return null
    this.actions += 2
    plan.masts++
    plan.capacity += mastCapacity(s.network, gen)
    return cable.state
  }

  /** Mastpunkte, die die Stadtfläche abdecken (Sechseckgitter) */
  coveragePoints(city: City, gen: MastGeneration): { lat: number; lon: number }[] {
    const r = cityRadiusKm(city.population)
    const R = MASTS[gen].radiusKm
    if (r <= R * 0.95) return [{ lat: city.lat, lon: city.lon }]
    const d = R * 1.5
    const pts: { lat: number; lon: number }[] = []
    const kmLat = 111.32
    const kmLon = 111.32 * Math.cos((city.lat * Math.PI) / 180)
    for (let j = -10; j <= 10; j++) {
      for (let i = -10; i <= 10; i++) {
        const x = (i + (j % 2) * 0.5) * d
        const y = j * d * 0.866
        if (Math.hypot(x, y) > r + R * 0.3) continue
        pts.push({ lat: city.lat + y / kmLat, lon: city.lon + x / kmLon })
      }
    }
    return pts
  }

  /** Städte der Größe nach ausbauen: Abdeckung, Kapazität, Ortsnetz */
  buildCities(s0: GameState): GameState {
    let s = s0
    const world = this.world(s)
    const reserve = Math.max(300_000, (s.reports.at(-1)?.expenses ?? 0) * 0.5)
    const gen = this.bestGeneration(s)
    const homeTech = s.network.tech.homeTechs.at(-1) ?? 'dsl'
    // Länder mit Auslandsauftrag baut der Generalunternehmer, nicht der Bot
    const contracted = new Set(s.network.abroad.map((a) => a.iso))
    const cities = world.cities
      .filter(
        (c) =>
          isCityUnlocked(c, s.regions.phase) &&
          !s.network.derived.managedHomes?.[c.id] &&
          !contracted.has(countryOf(c)),
      )
      .sort((a, b) => b.population - a.population)
    let budgetLeft = 3_000 // höchstens so viele Bauaktionen pro Monat (Rechenzeit)
    // 1. Abdeckung und Ortsnetz, größte Städte zuerst
    for (const city of cities) {
      if (s.money < reserve || budgetLeft <= 0) break
      let plan = this.plans.get(city.id)
      if (!plan) {
        plan = { nodes: [], masts: 0, capacity: 0, covered: false, home: false, dataCenter: -1 }
        this.plans.set(city.id, plan)
      }
      if (plan.covered && plan.home) continue
      if (!plan.covered) {
        const pts = this.coveragePoints(city, gen)
        const cost = pts.length * (MASTS[gen].cost + 15_000) + NODE.cost * Math.ceil(pts.length / 5)
        if (s.money - reserve < cost) break
        for (const p of pts) {
          const next = this.addMast(s, city, plan, p, gen)
          if (!next) break
          s = next
          budgetLeft--
        }
        plan.covered = true
      }
      if (!plan.home) {
        const r = buildHome(s, world, city.id, homeTech, 1)
        if (!r.ok) break
        const link = this.linkFor(r.state, city, plan)
        if (!link) break
        const cable = buildCable(link.state, { kind: 'home', id: r.id }, { kind: 'node', id: link.node })
        if (!cable.ok) break
        s = cable.state
        this.actions += 2
        plan.home = true
        budgetLeft--
      }
    }
    // 2. Kapazität für die erwarteten Kunden, größter Mangel zuerst
    const short = cities
      .map((c) => ({ c, plan: this.plans.get(c.id) }))
      .filter((x) => x.plan?.covered && x.plan.capacity < x.c.population * CAPACITY_PER_PERSON)
      .sort(
        (a, b) =>
          b.c.population * CAPACITY_PER_PERSON -
          b.plan!.capacity -
          (a.c.population * CAPACITY_PER_PERSON - a.plan!.capacity),
      )
    for (const { c, plan } of short) {
      const need = c.population * CAPACITY_PER_PERSON
      while (plan!.capacity < need && budgetLeft > 0 && s.money > reserve + MASTS[gen].cost * 2) {
        const next = this.addMast(s, c, plan!, { lat: c.lat, lon: c.lon }, gen)
        if (!next) break
        s = next
        budgetLeft--
      }
      if (budgetLeft <= 0 || s.money <= reserve + MASTS[gen].cost * 2) break
    }
    return s
  }

  abroad(s0: GameState): GameState {
    let s = s0
    const world = this.world(s)
    const running = s.network.abroad.filter((c) => c.doneDay === null).length
    if (running >= ABROAD.maxParallel) return s
    const list = abroadCountries(s, world)
      .filter((c) => !s.network.abroad.some((a) => a.iso === c.iso))
      .map((c) => ({ c, q: abroadQuote(s, world, c.iso) }))
      .filter((x) => x.q.ok)
      .map((x) => ({ iso: x.c.iso, q: (x.q as Extract<typeof x.q, { ok: true }>).quote }))
      .sort((a, b) => a.q.totalCost / Math.max(1, a.q.revenue) - b.q.totalCost / Math.max(1, b.q.revenue))
    // Alle laufenden Raten zusammen höchstens die Hälfte der Monatseinnahmen (sonst droht die Pleite)
    const limit = (s.reports.at(-1)?.income ?? 0) * 0.5
    let committed = s.network.abroad
      .filter((c) => c.doneDay === null && !c.paused)
      .reduce((sum, c) => sum + c.monthlyFee, 0)
    for (const { iso, q } of list) {
      if (s.network.abroad.filter((c) => c.doneDay === null).length >= ABROAD.maxParallel) break
      if (committed + q.monthlyFee > limit) continue
      // Rücklage: drei Monatsraten
      if (s.money < q.monthlyFee * 3) continue
      const r = startAbroad(s, world, iso)
      if (r.ok) {
        s = r.state
        committed += q.monthlyFee
        this.actions++
      }
    }
    return s
  }

  satellites(s0: GameState): GameState {
    let s = s0
    const model = s.network.tech.satelliteModels.at(-1)
    if (!model) return s
    if (this.satPoints.length === 0) {
      const n = 64
      const golden = Math.PI * (3 - Math.sqrt(5))
      for (let i = 0; i < n; i++) {
        const y = 1 - (2 * (i + 0.5)) / n
        const lon = ((i * golden * 180) / Math.PI) % 360
        this.satPoints.push({ lat: (Math.asin(y) * 180) / Math.PI, lon: lon > 180 ? lon - 360 : lon })
      }
    }
    // Jedes Modell bekommt das ganze Gitter: Ein neues Modell mit größerer Reichweite schließt die Lücken
    const reserve = s.regions.phase === 'welt' ? 50_000_000 : 80_000_000
    const ofModel = () => s.network.satellites.filter((x) => x.model === model).length
    while (ofModel() < this.satPoints.length && s.money > reserve) {
      const at = this.satPoints[ofModel()]!
      const r = buildSatellite(s, at, model)
      if (!r.ok) break
      s = r.state
      this.actions++
    }
    return s
  }
}

// ---------------------------------------------------------------- Lauf

interface YearRow {
  year: number
  phase: string
  money: number
  debt: number
  income: number
  expenses: number
  operating: number
  mobile: number
  home: number
  masts: number
  supply: number
  surface: number
  value: number
  own: number
  actions: number
  msPerDay: number
}

it(
  'Balancing-Simulation',
  () => {
    const worlds = loadWorld()
    const bot = new Bot(worlds)
    let s = createInitialState(SEED, 'Sim Telekom')
    s = { ...s, network: recomputeNetwork(s.network, bot.world(s)) }
    const rows: YearRow[] = []
    const phaseDays: Record<string, number> = { niedersachsen: 0 }
    let t0 = performance.now()
    let days = 0
    for (let d = 0; d < MAX_YEARS * 365; d++) {
      if (dayToDate(s.day).day === 1 || d === 0) s = bot.month(s)
      const before = s.regions.phase
      s = advanceDay(s, { cities: worlds[s.regions.phase], loadedPhase: s.regions.phase })
      days++
      if (s.regions.phase !== before) {
        phaseDays[s.regions.phase] = s.day
        // Spielstand zum Nachmessen (z. B. Rechenzeit einer Phase) und zum Laden im Browser
        if (process.env.SIM_SNAPSHOTS)
          writeFileSync(`${process.env.SIM_SNAPSHOTS}/${s.regions.phase}.json`, JSON.stringify(s))
        log(`Phase ${s.regions.phase} am Tag ${s.day} (${(s.day / 365).toFixed(1)} Jahre)`)
      }
      if (s.status === 'bankrupt') {
        log('Insolvent am Tag', s.day)
        break
      }
      const date = dayToDate(s.day)
      if (date.month === 1 && date.day === 1) {
        const last = s.reports.at(-1)!
        const t = ledgerTotals(last.ledger)
        const w = bot.world(s)
        const row: YearRow = {
          year: date.year,
          phase: s.regions.phase,
          money: Math.round(s.money),
          debt: last.debt,
          income: Math.round(last.income),
          expenses: Math.round(last.expenses),
          operating: Math.round(t.operating),
          mobile: Math.round(totalMobileCustomers(s.mobile)),
          home: Math.round(totalHomeCustomers(s.home)),
          masts: s.network.masts.length,
          supply: Math.round(regionSupply(s, w).share * 1000) / 10,
          surface: Math.round(s.network.derived.satelliteSurface * 1000) / 10,
          value: companyValue(s).value,
          own: Math.round(ownShare(s.equity) * 100),
          actions: bot.actions,
          msPerDay: Math.round(((performance.now() - t0) / days) * 10) / 10,
        }
        rows.push(row)
        t0 = performance.now()
        days = 0
        const m = (v: number) => `${(v / 1e6).toFixed(1)}M`
        log(
          `${row.year} ${row.phase.padEnd(13)} [${Object.entries(last.ledger)
            .filter(([, v]) => Math.abs(v ?? 0) > 50_000)
            .map(([k, v]) => `${k} ${m(v ?? 0)}`)
            .join(
              ', ',
            )}]\n     Geld ${m(row.money)} Schuld ${m(row.debt)} Ein ${m(row.income)} Aus ${m(row.expenses)} Betr ${m(row.operating)} | Mobil ${m(row.mobile)} Heim ${m(row.home)} Masten ${row.masts} | Vers ${row.supply}% Fläche ${row.surface}% | Wert ${m(row.value)} Anteil ${row.own}% | Aktionen ${row.actions} | Forschung ${s.research.done.length} | ${row.msPerDay} ms/Tag`,
        )
      }
      if (s.victory) {
        log(`SIEG am Tag ${s.day} (${(s.day / 365).toFixed(1)} Jahre)`, JSON.stringify(gameStats(s)))
        break
      }
    }
    const w = bot.world(s)
    log(
      'Ende',
      JSON.stringify({ phaseDays, victory: s.victory?.day ?? null, progress: victoryProgress(s, w) }),
    )
    if (process.env.SIM_OUT) writeFileSync(process.env.SIM_OUT, JSON.stringify({ rows, phaseDays }, null, 1))
  },
  24 * 3600 * 1000,
)
