import { dayToDate, daysInMonthOf } from './calendar'
import { PARTNER_SETTINGS, PARTNERS_BY_ID, type PartnerSpec } from './data/partners'
import { phaseIndex, type RegionPhase } from './data/regions'
import { book } from './finance'
import { addMessage } from './messages'
import type { GameState } from './state'
import { refreshTech } from './techState'
import type { GameWorld } from './world'

/** Partnerfirmen unter Vertrag (konzept/02-spielfunktionen.md, Abschnitt 8.2). Boni wirken über net.tech. */
export interface PartnerContract {
  partnerId: string
  /** Spieltag der Unterschrift */
  sinceDay: number
}

export interface PartnerState {
  contracts: PartnerContract[]
}

export function createPartnerState(): PartnerState {
  return { contracts: [] }
}

export type PartnerError = 'unknown' | 'active' | 'noSlot' | 'phase' | 'needsSatellites' | 'notActive'
export type PartnerResult = { ok: true; state: GameState } | { ok: false; error: PartnerError }

/** Gleichzeitige Verträge in dieser Spielphase */
export function partnerSlots(phase: RegionPhase): number {
  return PARTNER_SETTINGS.slots[phase]
}

/** Warum kann dieser Partner gerade nicht unter Vertrag genommen werden? null = möglich. */
export function signBlocker(state: GameState, spec: PartnerSpec): PartnerError | null {
  const p = state.partners
  if (p.contracts.some((c) => c.partnerId === spec.id)) return 'active'
  if (phaseIndex(spec.minPhase) > phaseIndex(state.regions.phase)) return 'phase'
  if (spec.needsSatellites && state.network.tech.satelliteModels.length === 0) return 'needsSatellites'
  if (p.contracts.length >= partnerSlots(state.regions.phase)) return 'noSlot'
  return null
}

/** Partnervertrag unterschreiben. Die Gebühr läuft ab heute und wird zum Monatsende abgerechnet. */
export function signPartner(state: GameState, world: GameWorld, id: string): PartnerResult {
  const spec = PARTNERS_BY_ID[id]
  if (!spec) return { ok: false, error: 'unknown' }
  const blocker = signBlocker(state, spec)
  if (blocker) return { ok: false, error: blocker }
  const next: GameState = {
    ...state,
    partners: { contracts: [...state.partners.contracts, { partnerId: id, sinceDay: state.day }] },
  }
  return {
    ok: true,
    state: addMessage(refreshTech(next, world), 'success', 'partnerSigned', { partner: id }),
  }
}

/** Gebühr für die Tage des laufenden Monats ab `fromDay` bis heute (anteilig). */
function feeSoFar(state: GameState, spec: PartnerSpec, sinceDay: number): number {
  const monthStart = state.day - (dayToDate(state.day).day - 1)
  const days = Math.max(0, state.day - Math.max(sinceDay, monthStart))
  return (spec.monthlyFee * days) / daysInMonthOf(state.day)
}

export interface CancelQuote {
  /** Anteilige Gebühr für den laufenden Monat */
  feeThisMonth: number
  /** Ablöse für die restlichen Monate der Mindestlaufzeit */
  penalty: number
  /** Noch offene Monate der Mindestlaufzeit */
  monthsLeft: number
}

/** Was kostet die Kündigung heute? */
export function cancelQuote(state: GameState, id: string): CancelQuote | null {
  const spec = PARTNERS_BY_ID[id]
  const contract = state.partners.contracts.find((c) => c.partnerId === id)
  if (!spec || !contract) return null
  const monthsRun = (state.day - contract.sinceDay) / (365 / 12)
  const monthsLeft = Math.max(0, Math.ceil(PARTNER_SETTINGS.minMonths - monthsRun - 1e-9))
  return {
    feeThisMonth: Math.round(feeSoFar(state, spec, contract.sinceDay)),
    penalty: monthsLeft * spec.monthlyFee,
    monthsLeft,
  }
}

/** Vertrag kündigen: anteilige Gebühr und ggf. Ablöse werden sofort gebucht, die Boni enden. */
export function cancelPartner(state: GameState, world: GameWorld, id: string): PartnerResult {
  const q = cancelQuote(state, id)
  if (!q) return { ok: false, error: 'notActive' }
  let next = book(state, 'partners', -(q.feeThisMonth + q.penalty))
  next = { ...next, partners: { contracts: next.partners.contracts.filter((c) => c.partnerId !== id) } }
  return {
    ok: true,
    state: addMessage(refreshTech(next, world), 'info', 'partnerCancelled', { partner: id }),
  }
}

/** Monatsgebühren aller Partner für den abgelaufenen Monat (anteilig ab Unterschrift). Am 1. aufrufen. */
export function partnerFees(state: GameState): number {
  const daysInMonth = dayToDate(state.day - 1).day
  const monthStart = state.day - daysInMonth
  let sum = 0
  for (const c of state.partners.contracts) {
    const spec = PARTNERS_BY_ID[c.partnerId]
    if (!spec) continue
    const days = Math.max(0, state.day - Math.max(c.sinceDay, monthStart))
    sum += (spec.monthlyFee * Math.min(days, daysInMonth)) / daysInMonth
  }
  return Math.round(sum)
}

/** Faktor auf Marketing-Kosten durch Partner */
export function marketingCostFactor(state: Pick<GameState, 'partners'>): number {
  let f = 1
  for (const c of state.partners.contracts) {
    for (const e of PARTNERS_BY_ID[c.partnerId]?.effects ?? []) if (e.kind === 'marketing') f *= e.factor
  }
  return f
}
