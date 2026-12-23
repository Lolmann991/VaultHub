/**
 * Fördermittel für ländliche, unterversorgte Städte: Antrag → Bescheid nach Bearbeitungszeit →
 * Auszahlung eines Anteils der Baukosten, sobald dort gebaut wird. Reine Funktionen.
 */
import { dayToDate } from '../calendar'
import { SUBSIDIES, type SubsidyProgram } from '../data/finance'
import { MASTS } from '../data/network'
import { isCityUnlocked } from '../data/regions'
import { book } from '../finance'
import { distanceKm, type City } from '../geo'
import { addMessage } from '../messages'
import { homeAreaOfCity } from '../network/homeBuild'
import type { GameState } from '../state'
import type { GameWorld } from '../world'
import type { FinanceState, SubsidyGrant } from './types'

/** Warum eine Stadt (gerade) nicht förderfähig ist. */
export type EligibilityProblem = 'locked' | 'tooLarge' | 'served'
export type GrantError = EligibilityProblem | 'notFound' | 'alreadyOpen' | 'tooMany'

const isOpen = (g: SubsidyGrant) => g.status === 'pending' || g.status === 'approved'

function cityOf(world: GameWorld, cityId: number): City | undefined {
  return world.cities.find((c) => c.id === cityId)
}

/** Grundbedingungen eines Programms für eine Stadt (ohne Blick auf offene Anträge). */
export function eligibilityProblem(
  state: GameState,
  program: SubsidyProgram,
  city: City,
): EligibilityProblem | null {
  if (!isCityUnlocked(city, state.regions.phase)) return 'locked'
  if (city.population > SUBSIDIES.maxPopulation) return 'tooLarge'
  if (program === 'broadband') {
    const area = homeAreaOfCity(state.network, city.id)
    // Gefördert wird ein neues Ortsnetz oder der Umstieg weg von DSL
    if (area && (area.technology !== 'dsl' || area.upgrade || area.buildDaysLeft > 0)) return 'served'
  } else if ((state.network.derived.cityCoverage[city.id] ?? 0) >= SUBSIDIES.mobileCoverageBelow) {
    return 'served'
  }
  return null
}

/** Offener Antrag oder Bescheid eines Programms für eine Stadt */
export function openGrant(
  fin: FinanceState,
  program: SubsidyProgram,
  cityId: number,
): SubsidyGrant | undefined {
  return fin.grants.find((g) => g.program === program && g.cityId === cityId && isOpen(g))
}

export function grantEligibility(
  state: GameState,
  world: GameWorld,
  program: SubsidyProgram,
  cityId: number,
): GrantError | null {
  const city = cityOf(world, cityId)
  if (!city) return 'notFound'
  if (openGrant(state.finance, program, cityId)) return 'alreadyOpen'
  const problem = eligibilityProblem(state, program, city)
  if (problem) return problem
  const open = state.finance.grants.filter((g) => g.program === program && isOpen(g)).length
  if (open >= SUBSIDIES.maxOpenPerProgram) return 'tooMany'
  return null
}

/** Restlicher Fördertopf des laufenden Jahres */
export function remainingBudget(fin: FinanceState, program: SubsidyProgram): number {
  return Math.max(
    0,
    SUBSIDIES.programs[program].yearlyBudget + fin.subsidyBonus[program] - fin.subsidyUsed[program],
  )
}

export type GrantResult = { ok: true; state: GameState; id: number } | { ok: false; error: GrantError }

/** Förderantrag stellen; entschieden wird nach `SUBSIDIES.decisionDays` Tagen. */
export function applyForGrant(
  state: GameState,
  world: GameWorld,
  program: SubsidyProgram,
  cityId: number,
): GrantResult {
  const error = grantEligibility(state, world, program, cityId)
  if (error) return { ok: false, error }
  const fin = state.finance
  const grant: SubsidyGrant = {
    id: fin.nextId,
    program,
    cityId,
    status: 'pending',
    appliedDay: state.day,
    decisionDay: state.day + SUBSIDIES.decisionDays,
    expiresDay: null,
    paid: 0,
    rejection: null,
  }
  return {
    ok: true,
    id: grant.id,
    state: { ...state, finance: { ...fin, nextId: fin.nextId + 1, grants: [...fin.grants, grant] } },
  }
}

/** Täglich: Anträge entscheiden, abgelaufene Bescheide schließen. */
export function advanceSubsidies(state: GameState, world: GameWorld): GameState {
  const due = state.finance.grants.some(
    (g) =>
      (g.status === 'pending' && g.decisionDay <= state.day) ||
      (g.status === 'approved' && g.expiresDay !== null && g.expiresDay <= state.day),
  )
  if (!due) return state

  let next = state
  const messages: [string, Record<string, string | number>][] = []
  const grants = state.finance.grants.map((g): SubsidyGrant => {
    const cityName = cityOf(world, g.cityId)?.name ?? '?'
    if (g.status === 'pending' && g.decisionDay <= state.day) {
      const city = cityOf(world, g.cityId)
      const rejection =
        !city || eligibilityProblem(state, g.program, city)
          ? 'notEligible'
          : remainingBudget(state.finance, g.program) <= 0
            ? 'budget'
            : null
      if (rejection) {
        messages.push(['grantRejected', { city: cityName, program: g.program, rejection }])
        return { ...g, status: 'rejected', rejection }
      }
      messages.push(['grantApproved', { city: cityName, program: g.program }])
      return { ...g, status: 'approved', expiresDay: state.day + SUBSIDIES.validDays }
    }
    if (g.status === 'approved' && g.expiresDay !== null && g.expiresDay <= state.day) {
      messages.push(['grantExpired', { city: cityName, program: g.program }])
      return { ...g, status: 'expired' }
    }
    return g
  })
  next = { ...next, finance: { ...next.finance, grants: trimGrants(grants) } }
  for (const [key, params] of messages) {
    next = addMessage(next, key === 'grantApproved' ? 'success' : 'warning', key, params)
  }
  return next
}

/** Abgeschlossene Anträge auf die letzten `keepFinished` begrenzen (offene bleiben immer). */
function trimGrants(grants: SubsidyGrant[]): SubsidyGrant[] {
  const finished = grants.filter((g) => !isOpen(g))
  if (finished.length <= SUBSIDIES.keepFinished) return grants
  const drop = new Set(finished.slice(0, finished.length - SUBSIDIES.keepFinished).map((g) => g.id))
  return grants.filter((g) => !drop.has(g.id))
}

/** Neues Kalenderjahr: Fördertöpfe auffüllen. */
export function refreshSubsidyYear(state: GameState): GameState {
  const year = dayToDate(state.day).year
  if (year === state.finance.subsidyYear) return state
  return {
    ...state,
    finance: {
      ...state.finance,
      subsidyYear: year,
      subsidyUsed: { broadband: 0, mobile: 0 },
      subsidyBonus: { broadband: 0, mobile: 0 },
    },
  }
}

/** Zahlt einen bewilligten Bescheid für Baukosten aus (Anteil, Höchstbetrag, Resttopf). */
function payGrant(state: GameState, world: GameWorld, grant: SubsidyGrant, cost: number): GameState {
  const spec = SUBSIDIES.programs[grant.program]
  const amount = Math.round(
    Math.min(cost * spec.share, spec.maxPerCity, remainingBudget(state.finance, grant.program)),
  )
  if (amount <= 0) return state
  let next = book(state, 'subsidies', amount)
  const fin = next.finance
  next = {
    ...next,
    finance: {
      ...fin,
      subsidyUsed: { ...fin.subsidyUsed, [grant.program]: fin.subsidyUsed[grant.program] + amount },
      grants: fin.grants.map((g) => (g.id === grant.id ? { ...g, status: 'used', paid: amount } : g)),
    },
  }
  return addMessage(next, 'success', 'subsidyPaid', {
    city: cityOf(world, grant.cityId)?.name ?? '?',
    program: grant.program,
    amount,
  })
}

const approved = (state: GameState, program: SubsidyProgram) =>
  state.finance.grants.filter((g) => g.program === program && g.status === 'approved')

/**
 * Nach dem Bau eines Masts: Gibt es einen Mobilfunk-Bescheid für eine Stadt im Funkkreis,
 * wird ein Anteil der Baukosten erstattet (ein Bescheid je Mast, die nächste Stadt zuerst).
 */
export function claimMastSubsidy(state: GameState, world: GameWorld, mastId: number): GameState {
  const mast = state.network.masts.find((m) => m.id === mastId)
  if (!mast) return state
  const spec = MASTS[mast.generation]
  const candidates = approved(state, 'mobile')
    .map((g) => ({ g, city: cityOf(world, g.cityId) }))
    .filter((x): x is { g: SubsidyGrant; city: City } => x.city !== undefined)
    .map((x) => ({ ...x, d: distanceKm(mast, x.city) }))
    .filter((x) => x.d <= spec.radiusKm)
    .sort((a, b) => a.d - b.d)
  const best = candidates[0]
  return best ? payGrant(state, world, best.g, spec.cost) : state
}

/** Nach Bau oder Aufrüstung eines Ortsnetzes: Breitband-Bescheid der Stadt auszahlen. */
export function claimHomeSubsidy(
  state: GameState,
  world: GameWorld,
  cityId: number,
  cost: number,
): GameState {
  const grant = approved(state, 'broadband').find((g) => g.cityId === cityId)
  return grant ? payGrant(state, world, grant, cost) : state
}

/** Erwartete Förderung für Baukosten in einer Stadt (für die Anzeige vor dem Bau). */
export function expectedSubsidy(state: GameState, program: SubsidyProgram, cost: number): number {
  const spec = SUBSIDIES.programs[program]
  return Math.round(Math.min(cost * spec.share, spec.maxPerCity, remainingBudget(state.finance, program)))
}
