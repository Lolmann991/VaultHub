/**
 * Upgrade-Automatik (konzept/02-spielfunktionen.md, Abschnitt 8.3): Masten und Ortsnetze werden
 * automatisch modernisiert, bis zu einem Monatsbudget. Dazu die Abrechnung der Automatik-Kosten.
 */
import { AUTO_UPGRADE } from './data/automation'
import { HOME_TECH_ORDER, type HomeTech } from './data/home'
import { MAST_GENERATIONS, MASTS, type MastGeneration } from './data/network'
import { addMessage } from './messages'
import { MAST_UPGRADE_COST_SHARE, upgradeMast } from './network/build'
import { buildHome, homeWorkQuote } from './network/homeBuild'
import { scaledCost } from './network/tech'
import type { GameState } from './state'
import type { GameWorld } from './world'

export interface UpgradeSettings {
  /** Monatsbudget für Upgrades (0 = aus) */
  budget: number
  /** Masten bis zu dieser Generation aufrüsten (null = Masten nicht anfassen) */
  mastTarget: MastGeneration | null
  /** Ortsnetze auf diese Technik umbauen (null = Ortsnetze nicht anfassen) */
  homeTarget: HomeTech | null
}

export interface AutomationState {
  upgrade: UpgradeSettings
  /** Im laufenden Monat für Upgrades ausgegeben (Baukosten) */
  upgradeSpent: number
  /** Im laufenden Monat beauftragte Upgrades */
  upgradedMasts: number
  upgradedHomes: number
  /** Aufgelaufene Gebühr der Upgrade-Automatik im laufenden Monat */
  upgradeDue: number
  /** Aufgelaufene Raten und Betriebskosten des Auslandsausbaus im laufenden Monat */
  abroadDue: number
}

export function createAutomationState(): AutomationState {
  return {
    upgrade: { budget: 0, mastTarget: '4G', homeTarget: 'vdsl' },
    upgradeSpent: 0,
    upgradedMasts: 0,
    upgradedHomes: 0,
    upgradeDue: 0,
    abroadDue: 0,
  }
}

const DAYS_PER_MONTH = 365 / 12

export function hasFeature(state: GameState, feature: 'autoAbroad' | 'autoUpgrade'): boolean {
  return state.network.tech.features.includes(feature)
}

/** Einstellungen der Upgrade-Automatik ändern. Ungültige Werte werden abgelehnt (null). */
export function setUpgradeSettings(state: GameState, patch: Partial<UpgradeSettings>): GameState | null {
  if (!hasFeature(state, 'autoUpgrade')) return null
  const upgrade = { ...state.automation.upgrade, ...patch }
  if (!(AUTO_UPGRADE.budgets as readonly number[]).includes(upgrade.budget)) return null
  if (upgrade.mastTarget !== null && !MAST_GENERATIONS.includes(upgrade.mastTarget)) return null
  if (upgrade.homeTarget !== null && !HOME_TECH_ORDER.includes(upgrade.homeTarget)) return null
  return { ...state, automation: { ...state.automation, upgrade } }
}

/** Ziel-Generation, die tatsächlich gebaut werden kann (höchstens das eingestellte Ziel). */
function reachableMastTarget(state: GameState): MastGeneration | null {
  const target = state.automation.upgrade.mastTarget
  if (!target) return null
  const allowed = state.network.tech.mastGenerations.filter(
    (g) => MAST_GENERATIONS.indexOf(g) <= MAST_GENERATIONS.indexOf(target),
  )
  return allowed.sort((a, b) => MAST_GENERATIONS.indexOf(b) - MAST_GENERATIONS.indexOf(a))[0] ?? null
}

function reachableHomeTarget(state: GameState): HomeTech | null {
  const target = state.automation.upgrade.homeTarget
  if (!target) return null
  const allowed = state.network.tech.homeTechs.filter(
    (t) => HOME_TECH_ORDER.indexOf(t) <= HOME_TECH_ORDER.indexOf(target),
  )
  return allowed.sort((a, b) => HOME_TECH_ORDER.indexOf(b) - HOME_TECH_ORDER.indexOf(a))[0] ?? null
}

export interface UpgradeBacklog {
  masts: number
  homes: number
  /** Geschätzte Kosten aller offenen Upgrades */
  cost: number
}

type Job = { kind: 'mast'; id: number; cost: number } | { kind: 'home'; cityId: number; cost: number }

/** Was die Automatik noch zu tun hätte (älteste Technik zuerst, Masten und Ortsnetze abwechselnd). */
function upgradeJobs(state: GameState): Job[] {
  const net = state.network
  const mastTarget = reachableMastTarget(state)
  const homeTarget = reachableHomeTarget(state)
  const masts: Job[] = []
  const homes: Job[] = []
  if (mastTarget) {
    const list = net.masts
      .filter((m) => m.buildDaysLeft <= 0 && !m.upgrade)
      .filter((m) => MAST_GENERATIONS.indexOf(m.generation) < MAST_GENERATIONS.indexOf(mastTarget))
      .sort(
        (a, b) =>
          MAST_GENERATIONS.indexOf(a.generation) - MAST_GENERATIONS.indexOf(b.generation) || a.id - b.id,
      )
    // gleiche Rechnung wie quoteMastUpgrade(), aber ohne Suche je Mast
    const cost = scaledCost(MASTS[mastTarget].cost * MAST_UPGRADE_COST_SHARE, net.tech, 'mast')
    for (const m of list) masts.push({ kind: 'mast', id: m.id, cost })
  }
  if (homeTarget) {
    const list = net.homes
      .filter((h) => h.buildDaysLeft <= 0 && !h.upgrade)
      .filter((h) => HOME_TECH_ORDER.indexOf(h.technology) < HOME_TECH_ORDER.indexOf(homeTarget))
      .sort(
        (a, b) =>
          HOME_TECH_ORDER.indexOf(a.technology) - HOME_TECH_ORDER.indexOf(b.technology) ||
          b.households - a.households,
      )
    // bessere Technik baut alle Anschlüsse neu (wie quoteHome())
    for (const h of list) {
      const cost = homeWorkQuote(homeTarget, h.households * h.degree, net.tech).cost
      homes.push({ kind: 'home', cityId: h.cityId, cost })
    }
  }
  const jobs: Job[] = []
  for (let i = 0; i < Math.max(masts.length, homes.length); i++) {
    if (masts[i]) jobs.push(masts[i]!)
    if (homes[i]) jobs.push(homes[i]!)
  }
  return jobs
}

/** Offene Upgrades für die Anzeige. */
export function upgradeBacklog(state: GameState): UpgradeBacklog {
  const jobs = upgradeJobs(state)
  return {
    masts: jobs.filter((j) => j.kind === 'mast').length,
    homes: jobs.filter((j) => j.kind === 'home').length,
    cost: jobs.reduce((s, j) => s + j.cost, 0),
  }
}

/** Ist die Upgrade-Automatik eingeschaltet (erforscht und Budget gesetzt)? */
export function upgradeActive(state: GameState): boolean {
  return hasFeature(state, 'autoUpgrade') && state.automation.upgrade.budget > 0
}

/**
 * Täglich: Gebühr anrechnen und neue Upgrades beauftragen, solange Monatsbudget und Rücklage reichen.
 * Bezahlt wird wie beim Handbau sofort (Kategorie construction).
 */
export function advanceAutoUpgrade(state: GameState, world: GameWorld): GameState {
  if (!upgradeActive(state)) return state
  let next: GameState = {
    ...state,
    automation: {
      ...state.automation,
      upgradeDue: state.automation.upgradeDue + AUTO_UPGRADE.monthlyFee / DAYS_PER_MONTH,
    },
  }
  let started = 0
  for (const job of upgradeJobs(next)) {
    if (started >= AUTO_UPGRADE.maxPerDay) break
    const a = next.automation
    if (a.upgradeSpent + job.cost > a.upgrade.budget) continue
    if (next.money - job.cost < AUTO_UPGRADE.reserve) break
    if (job.kind === 'mast') {
      const target = reachableMastTarget(next)!
      const r = upgradeMast(next, job.id, target)
      if (!r.ok) continue
      const net = r.state.network
      next = {
        ...r.state,
        network: {
          ...net,
          masts: net.masts.map((m) =>
            m.id === job.id && m.upgrade ? { ...m, upgrade: { ...m.upgrade, auto: true } } : m,
          ),
        },
        automation: { ...a, upgradeSpent: a.upgradeSpent + job.cost, upgradedMasts: a.upgradedMasts + 1 },
      }
    } else {
      const area = next.network.homes.find((h) => h.cityId === job.cityId)!
      const r = buildHome(next, world, job.cityId, reachableHomeTarget(next)!, area.degree)
      if (!r.ok) continue
      const net = r.state.network
      next = {
        ...r.state,
        network: {
          ...net,
          homes: net.homes.map((h) =>
            h.cityId === job.cityId && h.upgrade ? { ...h, upgrade: { ...h.upgrade, auto: true } } : h,
          ),
        },
        automation: {
          ...a,
          upgradeSpent: a.upgradeSpent + (r.cost ?? job.cost),
          upgradedHomes: a.upgradedHomes + 1,
        },
      }
    }
    started++
  }
  return next
}

/** Zum Monatsabschluss: Zusammenfassung der Automatik als Nachricht, Zähler zurücksetzen. */
export function closeAutomationMonth(state: GameState): GameState {
  const a = state.automation
  let next = state
  if (a.upgradedMasts + a.upgradedHomes > 0) {
    next = addMessage(next, 'info', 'autoUpgradeMonth', {
      masts: a.upgradedMasts,
      homes: a.upgradedHomes,
      amount: Math.round(a.upgradeSpent),
    })
  }
  return {
    ...next,
    automation: { ...a, upgradeSpent: 0, upgradedMasts: 0, upgradedHomes: 0, upgradeDue: 0, abroadDue: 0 },
  }
}
