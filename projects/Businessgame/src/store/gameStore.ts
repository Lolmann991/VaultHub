import { create } from 'zustand'
import { repayLoan, takeLoan, type LoanError } from '../game/banking/loans'
import { applyForGrant, claimHomeSubsidy, claimMastSubsidy, type GrantError } from '../game/banking/subsidies'
import type { SubsidyProgram } from '../game/data/finance'
import type { Speed } from '../game/data/balancing'
import type { MastGeneration } from '../game/data/network'
import {
  buildCable,
  buildDataCenter,
  buildMast,
  buildNode,
  demolish,
  demolishCable,
  upgradeDataCenter,
  upgradeMast,
  type BuildError,
} from '../game/network/build'
import { buildHome } from '../game/network/homeBuild'
import { buildArea, type AreaSettings } from '../game/network/areaBuild'
import type { HomeTech } from '../game/data/home'
import {
  createHomeTariff,
  deleteHomeTariff,
  setHomeTariffStatus,
  updateHomeTariff,
  type HomeTariffError,
} from '../game/home/tariffs'
import type { HomeTariff, HomeTariffSpec } from '../game/home/types'
import {
  createTariff,
  deleteTariff,
  setTariffStatus,
  updateTariff,
  type TariffError,
} from '../game/mobile/tariffs'
import type { MobileTariff, MobileTariffSpec } from '../game/mobile/types'
import { recomputeNetwork } from '../game/network/topology'
import type { EntityRef } from '../game/network/types'
import {
  prioritizeResearch,
  queueResearch,
  setResearchBudget,
  unqueueResearch,
  type ResearchError,
  type ResearchResult,
} from '../game/research'
import { createInitialState, type GameState } from '../game/state'
import { worldCovers } from '../game/regions'
import { advanceDays } from '../game/tick'
import { EMPTY_WORLD, worldWithGrowth, type GameWorld } from '../game/world'
import { EVENTS } from '../game/data/events'
import type { CampaignType } from '../game/data/marketing'
import type { SatelliteModel } from '../game/data/satellites'
import { placeBid } from '../game/events'
import { startCampaign, type CampaignError } from '../game/marketing'
import { buildSatellite } from '../game/network/satellites'
import { cancelPartner, signPartner, type PartnerError } from '../game/partners'
import { startAbroad, toggleAbroadPause, type AbroadError } from '../game/abroad'
import { setUpgradeSettings, type UpgradeSettings } from '../game/automation'
import {
  acceptInvestor,
  buyback,
  capitalIncrease,
  goPublic,
  type EquityError,
  type EquityResult,
} from '../game/equity'
import { setRegionalPricing } from '../game/market'
import { useSettingsStore } from './settingsStore'
import { useUiStore } from './uiStore'

export type PlaceKind = 'mast' | 'node' | 'dataCenter'
export type ActionResult = { ok: true; id?: number } | { ok: false; reason: BuildError }
export type AreaActionResult =
  | {
      ok: true
      masts: number
      upgrades: number
      nodes: number
      dataCenters: number
      homes: number
      cost: number
    }
  | { ok: false; reason: BuildError | 'nothingToBuild' }
export type ResearchActionResult = { ok: true } | { ok: false; error: ResearchError }
export type LoanActionResult = { ok: true; id?: number } | { ok: false; error: LoanError }
export type GrantActionResult = { ok: true; id: number } | { ok: false; error: GrantError }
export type PartnerActionResult = { ok: true } | { ok: false; error: PartnerError }
export type CampaignActionResult = { ok: true } | { ok: false; error: CampaignError }
export type AbroadActionResult = { ok: true } | { ok: false; error: AbroadError }
export type EquityActionResult = { ok: true } | { ok: false; error: EquityError }
export type TariffActionResult =
  { ok: true; id: number } | { ok: false; errors: (TariffError | HomeTariffError)[] }

interface GameStore {
  game: GameState
  /** Weltdaten für Anzeige und Aktionen: Städte mit den Bevölkerungsänderungen aus Ereignissen */
  world: GameWorld
  /** Statische Weltdaten (Städte) wie geladen; erst nach dem Laden der Geodaten gefüllt */
  baseWorld: GameWorld
  speed: Speed
  /** Tempo vor der letzten Pause, für die Leertaste. */
  lastSpeed: Exclude<Speed, 0>
  setWorld: (world: GameWorld) => void
  setSpeed: (speed: Speed) => void
  togglePause: () => void
  advance: (days: number) => void
  /** Neues Spiel (setzt den Spielstand zurück, Spielkennung vergibt saveStore) */
  startGame: (seed: number, companyName: string) => void
  /** Geladenen und geprüften Spielstand übernehmen */
  loadGame: (game: GameState) => void
  place: (kind: PlaceKind, at: { lat: number; lon: number }, generation?: MastGeneration) => ActionResult
  connect: (a: EntityRef, b: EntityRef) => ActionResult
  /** Flächenbau: Masten, Knoten, Rechenzentren, Kabel und Heiminternet im Kreis um `center` */
  buildArea: (center: { lat: number; lon: number }, settings: AreaSettings) => AreaActionResult
  demolish: (ref: EntityRef) => void
  demolishCable: (id: number) => void
  createTariff: (spec: MobileTariffSpec) => TariffActionResult
  updateTariff: (id: number, spec: MobileTariffSpec) => TariffActionResult
  setTariffStatus: (id: number, status: MobileTariff['status']) => TariffActionResult
  deleteTariff: (id: number) => TariffActionResult
  /** Heiminternet: Ortsnetz einer Stadt bauen oder erweitern */
  buildHome: (cityId: number, technology: HomeTech, degree: number) => ActionResult
  upgradeDataCenter: (id: number) => ActionResult
  upgradeMast: (id: number, generation: MastGeneration) => ActionResult
  /** Satellit bauen und starten (Mittelpunkt der Ausleuchtzone) */
  launchSatellite: (at: { lat: number; lon: number }, model: SatelliteModel) => ActionResult
  signPartner: (id: string) => PartnerActionResult
  cancelPartner: (id: string) => PartnerActionResult
  startCampaign: (type: CampaignType, area: string, weeks: number) => CampaignActionResult
  /** Gebot für die Frequenzauktion (Index der Gebotsstufe oder null = kein Gebot) */
  placeBid: (bid: number | null) => boolean
  /** Auslandsausbau eines Landes beauftragen */
  startAbroad: (iso: string, homeTech?: HomeTech) => AbroadActionResult
  toggleAbroadPause: (iso: string) => AbroadActionResult
  /** Einstellungen der Upgrade-Automatik */
  setUpgradeSettings: (patch: Partial<UpgradeSettings>) => boolean
  /** Investor aufnehmen (nach Unterschrift auf dem Beteiligungsvertrag) */
  acceptInvestor: (id: string) => EquityActionResult
  /** Börsengang mit diesem Anteil neuer Aktien */
  goPublic: (stake: number) => EquityActionResult
  capitalIncrease: (stake: number) => EquityActionResult
  buyback: (stake: number) => EquityActionResult
  /** Tarifpreise je Land an die Kaufkraft anpassen (an/aus) */
  setRegionalPricing: (on: boolean) => void
  queueResearch: (id: string) => ResearchActionResult
  unqueueResearch: (id: string) => void
  prioritizeResearch: (id: string) => ResearchActionResult
  setResearchBudget: (budget: number) => ResearchActionResult
  /** Kredit aufnehmen (nach Unterschrift auf dem Kreditvertrag) */
  takeLoan: (amount: number, termMonths: number) => LoanActionResult
  repayLoan: (id: number, amount: number) => LoanActionResult
  applyForGrant: (program: SubsidyProgram, cityId: number) => GrantActionResult
  createHomeTariff: (spec: HomeTariffSpec) => TariffActionResult
  updateHomeTariff: (id: number, spec: HomeTariffSpec) => TariffActionResult
  setHomeTariffStatus: (id: number, status: HomeTariff['status']) => TariffActionResult
  deleteHomeTariff: (id: number) => TariffActionResult
}

export const useGameStore = create<GameStore>()((set, get) => ({
  game: createInitialState(1),
  world: EMPTY_WORLD,
  baseWorld: EMPTY_WORLD,
  speed: 0,
  lastSpeed: 1,
  setWorld: (baseWorld) =>
    set((s) => {
      const world = worldWithGrowth(baseWorld, s.game.events.growth)
      return { baseWorld, world, game: { ...s.game, network: recomputeNetwork(s.game.network, world) } }
    }),
  setSpeed: (speed) => {
    if (get().game.status !== 'running') return
    set((s) => ({ speed, lastSpeed: speed === 0 ? s.lastSpeed : speed }))
  },
  togglePause: () => {
    const { speed, lastSpeed, setSpeed } = get()
    setSpeed(speed === 0 ? lastSpeed : 0)
  },
  advance: (days) => {
    const { game: before, baseWorld } = get()
    // Städte der aktuellen Phase laden noch (z. B. direkt nach dem Laden eines Spielstands): Zeit anhalten
    if (!worldCovers(baseWorld, before.regions.phase)) return
    const game = advanceDays(before, days, baseWorld)
    if (game.events.growth !== before.events.growth) {
      set({ game, world: worldWithGrowth(baseWorld, game.events.growth) })
    } else set({ game })
    reactToChanges(before, game)
  },
  startGame: (seed, companyName) => {
    const game = createInitialState(seed, companyName)
    set((s) => ({
      game: { ...game, network: recomputeNetwork(game.network, s.baseWorld) },
      world: s.baseWorld,
      speed: 0,
    }))
    resetUi(0)
  },
  loadGame: (game) => {
    set((s) => {
      const world = worldWithGrowth(s.baseWorld, game.events.growth)
      return {
        // Ohne Weltdaten (Karte lädt noch) rechnet setWorld das Netz nach, sobald die Städte da sind
        game: world.cities.length ? { ...game, network: recomputeNetwork(game.network, world) } : game,
        world,
        speed: 0,
      }
    })
    resetUi(game.nextMessageId - 1)
  },
  place: (kind, at, generation) => {
    const game = get().game
    const r =
      kind === 'mast'
        ? buildMast(game, at, generation)
        : kind === 'node'
          ? buildNode(game, at)
          : buildDataCenter(game, at)
    if (!r.ok) return r
    // Mobilfunkförderung: bewilligter Bescheid für eine Stadt im Funkkreis
    set({ game: kind === 'mast' ? claimMastSubsidy(r.state, get().world, r.id) : r.state })
    return { ok: true, id: r.id }
  },
  buildArea: (center, settings) => {
    const world = get().world
    const r = buildArea(get().game, world, center, settings)
    if (!r.ok) return r
    // Förderung wie beim Einzelbau: bewilligte Bescheide für Masten und Ortsnetze einlösen
    let game = r.state
    for (const id of r.mastIds) game = claimMastSubsidy(game, world, id)
    for (const h of r.homes) game = claimHomeSubsidy(game, world, h.cityId, h.cost)
    set({ game })
    const { plan } = r
    return {
      ok: true,
      masts: plan.masts.length,
      upgrades: plan.mastUpgrades.length,
      nodes: plan.nodes.filter((n) => n.id === undefined).length,
      dataCenters: plan.dataCenters.filter((d) => d.id === undefined).length,
      homes: plan.homes.length,
      cost: plan.cost.total,
    }
  },
  connect: (a, b) => {
    const r = buildCable(get().game, a, b)
    if (!r.ok) return r
    set({ game: r.state })
    return { ok: true, id: r.id }
  },
  demolish: (ref) => set((s) => ({ game: demolish(s.game, ref, s.world) })),
  demolishCable: (id) => set((s) => ({ game: demolishCable(s.game, id, s.world) })),
  createTariff: (spec) => applyTariff(createTariff(get().game, spec)),
  updateTariff: (id, spec) => applyTariff(updateTariff(get().game, id, spec)),
  setTariffStatus: (id, status) => applyTariff(setTariffStatus(get().game, id, status)),
  deleteTariff: (id) => applyTariff(deleteTariff(get().game, id)),
  buildHome: (cityId, technology, degree) => {
    const r = buildHome(get().game, get().world, cityId, technology, degree)
    if (!r.ok) return r
    set({ game: claimHomeSubsidy(r.state, get().world, cityId, r.cost ?? 0) })
    return { ok: true, id: r.id }
  },
  upgradeDataCenter: (id) => {
    const r = upgradeDataCenter(get().game, id)
    if (!r.ok) return r
    set({ game: r.state })
    return { ok: true, id: r.id }
  },
  upgradeMast: (id, generation) => {
    const r = upgradeMast(get().game, id, generation)
    if (!r.ok) return r
    set({ game: r.state })
    return { ok: true, id: r.id }
  },
  launchSatellite: (at, model) => {
    const r = buildSatellite(get().game, at, model)
    if (!r.ok) return r
    set({ game: r.state })
    return { ok: true, id: r.id }
  },
  signPartner: (id) => {
    const r = signPartner(get().game, get().world, id)
    if (!r.ok) return r
    set({ game: r.state })
    return { ok: true }
  },
  cancelPartner: (id) => {
    const r = cancelPartner(get().game, get().world, id)
    if (!r.ok) return r
    set({ game: r.state })
    return { ok: true }
  },
  startCampaign: (type, area, weeks) => {
    const r = startCampaign(get().game, get().world, type, area, weeks)
    if (!r.ok) return r
    set({ game: r.state })
    return { ok: true }
  },
  placeBid: (bid) => {
    const game = placeBid(get().game, bid)
    if (game) set({ game })
    return game !== null
  },
  startAbroad: (iso, homeTech) => {
    const r = startAbroad(get().game, get().world, iso, homeTech)
    if (!r.ok) return r
    set({ game: r.state })
    return { ok: true }
  },
  toggleAbroadPause: (iso) => {
    const r = toggleAbroadPause(get().game, iso)
    if (!r.ok) return r
    set({ game: r.state })
    return { ok: true }
  },
  setUpgradeSettings: (patch) => {
    const game = setUpgradeSettings(get().game, patch)
    if (game) set({ game })
    return game !== null
  },
  acceptInvestor: (id) => applyEquity(acceptInvestor(get().game, id)),
  goPublic: (stake) => applyEquity(goPublic(get().game, stake)),
  capitalIncrease: (stake) => applyEquity(capitalIncrease(get().game, stake)),
  buyback: (stake) => applyEquity(buyback(get().game, stake)),
  setRegionalPricing: (on) => set((s) => ({ game: setRegionalPricing(s.game, on) })),
  queueResearch: (id) => applyResearch(queueResearch(get().game, id)),
  unqueueResearch: (id) => set((s) => ({ game: unqueueResearch(s.game, id) })),
  prioritizeResearch: (id) => applyResearch(prioritizeResearch(get().game, id)),
  setResearchBudget: (budget) => applyResearch(setResearchBudget(get().game, budget)),
  takeLoan: (amount, termMonths) => {
    const r = takeLoan(get().game, amount, termMonths)
    if (!r.ok) return r
    set({ game: r.state })
    return { ok: true, id: r.id }
  },
  repayLoan: (id, amount) => {
    const r = repayLoan(get().game, id, amount)
    if (!r.ok) return r
    set({ game: r.state })
    return { ok: true }
  },
  applyForGrant: (program, cityId) => {
    const r = applyForGrant(get().game, get().world, program, cityId)
    if (!r.ok) return r
    set({ game: r.state })
    return { ok: true, id: r.id }
  },
  createHomeTariff: (spec) => applyTariff(createHomeTariff(get().game, spec)),
  updateHomeTariff: (id, spec) => applyTariff(updateHomeTariff(get().game, id, spec)),
  setHomeTariffStatus: (id, status) => applyTariff(setHomeTariffStatus(get().game, id, status)),
  deleteHomeTariff: (id) => applyTariff(deleteHomeTariff(get().game, id)),
}))

function applyTariff(
  r: { ok: true; state: GameState; id: number } | { ok: false; errors: (TariffError | HomeTariffError)[] },
): TariffActionResult {
  if (!r.ok) return r
  useGameStore.setState({ game: r.state })
  return { ok: true, id: r.id }
}

function applyEquity(r: EquityResult): EquityActionResult {
  if (!r.ok) return r
  useGameStore.setState({ game: r.state })
  return { ok: true }
}

function applyResearch(r: ResearchResult): ResearchActionResult {
  if (!r.ok) return r
  useGameStore.setState({ game: r.state })
  return { ok: true }
}

/** Nach Spielstart oder Laden: Fenster, Auswahl und Werkzeug zurücksetzen. */
function resetUi(lastReadMessageId: number) {
  useUiStore.setState({ document: null, openApp: null, selection: null, tool: null, lastReadMessageId })
}

/** UI-Reaktionen auf Spielereignisse: Monatsbericht zeigen, bei Insolvenz anhalten. */
function reactToChanges(before: GameState, after: GameState) {
  if (after.status === 'bankrupt' && before.status !== 'bankrupt') {
    useGameStore.setState({ speed: 0 })
    useUiStore.getState().showDocument({ kind: 'gameOver' })
    return
  }
  const settings = useSettingsStore.getState()
  // Sieg: Urkunde mit Statistik, das Spiel hält an (danach Endlosspiel)
  if (after.victory && !before.victory) {
    useUiStore.getState().showDocument({ kind: 'victory' })
    useGameStore.setState({ speed: 0 })
    return
  }
  // Neue Region: Urkunde auf den Tisch (immer, das ist ein großer Moment)
  if (after.regions.phase !== before.regions.phase) {
    useUiStore.getState().showDocument({ kind: 'region', phase: after.regions.phase })
    useGameStore.setState({ speed: 0 })
    return
  }
  // Frequenzauktion angekündigt: Entscheidung auf Papier, Spiel hält an
  if (after.events.auction && !before.events.auction) {
    useUiStore.getState().showDocument({ kind: 'auction' })
    useGameStore.setState({ speed: 0 })
    return
  }
  // Schreiben zu Ereignissen (Politik, Auktionsergebnis) kommen als Papier
  const letter = after.events.history
    .filter(
      (e) => e.id >= before.events.nextId && (e.type === 'auctionResult' || EVENTS[e.type].paper === true),
    )
    .at(-1)
  if (letter) {
    useUiStore.getState().showDocument({ kind: 'event', id: letter.id })
    return
  }
  // Neuer Förderbescheid (bewilligt oder abgelehnt) kommt als Papier auf den Tisch
  const decided = after.finance.grants.find(
    (g) =>
      (g.status === 'approved' || g.status === 'rejected') &&
      before.finance.grants.find((b) => b.id === g.id)?.status === 'pending',
  )
  if (decided && settings.showReports) useUiStore.getState().showDocument({ kind: 'grant', id: decided.id })
  if (after.reports.length > before.reports.length) {
    if (settings.showReports) {
      useUiStore.getState().showDocument({ kind: 'report', index: after.reports.length - 1 })
    }
    if (settings.pauseOnReport) useGameStore.setState({ speed: 0 })
  }
}
