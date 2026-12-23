import { daysInMonthOf } from './calendar'
import { RESEARCH, RESEARCH_BY_ID, RESEARCH_SETTINGS, type ResearchSpec } from './data/research'
import { phaseIndex, type RegionPhase } from './data/regions'
import { addMessage } from './messages'
import { refreshTech } from './techState'
import type { GameState } from './state'
import type { GameWorld } from './world'

/** Forschungsabteilung: Budget, Warteschlange, Fortschritt (konzept/02-spielfunktionen.md, Abschnitt 7). */
export interface ResearchState {
  /** Monatsbudget in Euro (wird täglich anteilig in das erste Projekt der Warteschlange gesteckt) */
  budget: number
  /** Projekte in Reihenfolge; das erste wird gerade erforscht */
  queue: string[]
  /** Bereits investierte Euro je Projekt (bleibt erhalten, wenn ein Projekt aus der Warteschlange fliegt) */
  progress: Record<string, number>
  /** Abgeschlossene Forschungen (in Reihenfolge) */
  done: string[]
  /** Im laufenden Monat ausgegeben (wird zum Monatsende gebucht) */
  spent: number
}

export function createResearchState(): ResearchState {
  return { budget: RESEARCH_SETTINGS.startBudget, queue: [], progress: {}, done: [], spent: 0 }
}

export type ResearchError =
  'unknown' | 'done' | 'queued' | 'comingLater' | 'region' | 'requirements' | 'queueFull' | 'budget'
export type ResearchResult = { ok: true; state: GameState } | { ok: false; error: ResearchError }

export type ResearchStatus = 'done' | 'active' | 'queued' | 'available' | 'locked' | 'comingLater' | 'region'

/** Ist das Projekt in dieser Spielphase schon erforschbar? */
export function researchPhaseOk(spec: ResearchSpec, phase: RegionPhase): boolean {
  return !spec.minPhase || phaseIndex(spec.minPhase) <= phaseIndex(phase)
}

/** Status eines Projekts für die Anzeige im Baum. */
export function researchStatus(r: ResearchState, spec: ResearchSpec, phase: RegionPhase): ResearchStatus {
  if (r.done.includes(spec.id)) return 'done'
  if (r.queue[0] === spec.id) return 'active'
  if (r.queue.includes(spec.id)) return 'queued'
  if (spec.comingIn) return 'comingLater'
  if (!researchPhaseOk(spec, phase)) return 'region'
  return spec.requires.every((id) => r.done.includes(id)) ? 'available' : 'locked'
}

/** Fehlende Voraussetzungen (weder erforscht noch weiter vorne in der Warteschlange). */
export function missingRequirements(r: ResearchState, spec: ResearchSpec, queue = r.queue): string[] {
  return spec.requires.filter((id) => !r.done.includes(id) && !queue.includes(id))
}

/** Hängt ein Projekt an die Warteschlange an. Voraussetzungen müssen erforscht oder schon eingereiht sein. */
export function queueResearch(state: GameState, id: string): ResearchResult {
  const spec = RESEARCH_BY_ID[id]
  const r = state.research
  if (!spec) return { ok: false, error: 'unknown' }
  if (r.done.includes(id)) return { ok: false, error: 'done' }
  if (r.queue.includes(id)) return { ok: false, error: 'queued' }
  if (spec.comingIn) return { ok: false, error: 'comingLater' }
  if (!researchPhaseOk(spec, state.regions.phase)) return { ok: false, error: 'region' }
  if (missingRequirements(r, spec).length) return { ok: false, error: 'requirements' }
  if (r.queue.length >= RESEARCH_SETTINGS.maxQueue) return { ok: false, error: 'queueFull' }
  return { ok: true, state: { ...state, research: { ...r, queue: [...r.queue, id] } } }
}

/** Nimmt ein Projekt (und alles, was darauf aufbaut) aus der Warteschlange. Investiertes Geld bleibt angerechnet. */
export function unqueueResearch(state: GameState, id: string): GameState {
  const r = state.research
  const removed = new Set([id])
  let queue = r.queue.filter((q) => q !== id)
  // abhängige Projekte entfernen, bis nichts mehr fehlt
  for (let changed = true; changed;) {
    changed = false
    for (const q of queue) {
      if (missingRequirements(r, RESEARCH_BY_ID[q]!, queue).some((m) => removed.has(m))) {
        removed.add(q)
        queue = queue.filter((x) => x !== q)
        changed = true
      }
    }
  }
  return { ...state, research: { ...r, queue } }
}

/** Zieht ein Projekt an die Spitze, wenn seine Voraussetzungen schon erforscht sind. */
export function prioritizeResearch(state: GameState, id: string): ResearchResult {
  const r = state.research
  const spec = RESEARCH_BY_ID[id]
  if (!spec || !r.queue.includes(id)) return { ok: false, error: 'unknown' }
  if (missingRequirements(r, spec, []).length) return { ok: false, error: 'requirements' }
  return {
    ok: true,
    state: { ...state, research: { ...r, queue: [id, ...r.queue.filter((q) => q !== id)] } },
  }
}

export function setResearchBudget(state: GameState, budget: number): ResearchResult {
  if (!(RESEARCH_SETTINGS.budgets as readonly number[]).includes(budget))
    return { ok: false, error: 'budget' }
  return { ok: true, state: { ...state, research: { ...state.research, budget } } }
}

/** Noch fehlende Euro bis zum Abschluss. */
export function remainingCost(r: ResearchState, spec: ResearchSpec): number {
  return Math.max(0, spec.cost - (r.progress[spec.id] ?? 0))
}

/** Geschätzte Tage bis zum Abschluss eines Projekts in der Warteschlange (null ohne Budget / nicht eingereiht). */
export function daysUntilDone(r: ResearchState, id: string): number | null {
  const index = r.queue.indexOf(id)
  if (index < 0 || r.budget <= 0) return null
  const perDay = (r.budget * 12) / 365
  let euros = 0
  for (const q of r.queue.slice(0, index + 1)) euros += remainingCost(r, RESEARCH_BY_ID[q]!)
  return Math.ceil(euros / perDay)
}

/**
 * Ein Forschungstag: Tagesbudget in die Warteschlange stecken (Rest geht ins nächste Projekt).
 * Abgeschlossene Projekte schalten Technik frei (network.tech) und erzeugen eine Nachricht.
 * Geld fließt nur, solange etwas in der Warteschlange ist.
 */
export function advanceResearch(state: GameState, world: GameWorld): GameState {
  const r0 = state.research
  if (r0.budget <= 0 || r0.queue.length === 0) return state
  let budget = r0.budget / daysInMonthOf(state.day)
  let spent = 0
  const progress = { ...r0.progress }
  const queue = [...r0.queue]
  const finished: string[] = []
  while (budget > 1e-9 && queue.length > 0) {
    const spec = RESEARCH_BY_ID[queue[0]!]!
    const use = Math.min(budget, spec.cost - (progress[spec.id] ?? 0))
    progress[spec.id] = (progress[spec.id] ?? 0) + use
    budget -= use
    spent += use
    if (progress[spec.id]! >= spec.cost - 1e-6) {
      finished.push(spec.id)
      delete progress[spec.id]
      queue.shift()
    }
  }
  let next: GameState = {
    ...state,
    research: { ...r0, queue, progress, done: [...r0.done, ...finished], spent: r0.spent + spent },
  }
  if (finished.length) {
    next = refreshTech(next, world)
    for (const id of finished) next = addMessage(next, 'success', 'researchDone', { research: id })
  }
  return next
}

/** Alle Projekte eines Zweigs, sortiert nach Spalte. */
export function researchOfBranch(branch: ResearchSpec['branch']): ResearchSpec[] {
  return RESEARCH.filter((r) => r.branch === branch).sort((a, b) => a.tier - b.tier)
}
