import type { CityStatus } from '../../game/customers/types'
import { SATISFACTION } from '../../game/data/customers'
import type { HomeTech } from '../../game/data/home'

export type Level = 'good' | 'ok' | 'bad'

/** Ampelstufe einer Zufriedenheit (0–1). */
export function satisfactionLevel(value: number): Level {
  return value >= SATISFACTION.good ? 'good' : value >= SATISFACTION.ok ? 'ok' : 'bad'
}

/** Ampelstufe einer Auslastung (Kunden / Kapazität). */
export function utilizationLevel(value: number): Level {
  return value <= 0.8 ? 'good' : value <= SATISFACTION.congestionStart ? 'ok' : 'bad'
}

export const LEVEL_TEXT: Record<Level, string> = {
  good: 'text-emerald-300',
  ok: 'text-amber-300',
  bad: 'text-red-300',
}

export const LEVEL_BG: Record<Level, string> = {
  good: 'bg-emerald-400',
  ok: 'bg-amber-400',
  bad: 'bg-red-400',
}

/** Farben auf dem Globus */
export const LEVEL_HEX: Record<Level, string> = {
  good: '#4ade80',
  ok: '#facc15',
  bad: '#f87171',
}

/** Ampelstufe einer Teilnote: unter der Problem-Schwelle höchstens gelb, unter 50 % rot. */
export function factorLevel(value: number, problemBelow: number): Level {
  if (value < SATISFACTION.ok) return 'bad'
  if (value < problemBelow || value < SATISFACTION.good) return 'ok'
  return 'good'
}

/** Globus-Farben der Heiminternet-Techniken (Ansicht „Internet“) */
export const HOME_TECH_HEX: Record<HomeTech, string> = {
  dsl: '#f59e0b',
  vdsl: '#facc15',
  cable: '#38bdf8',
  fiber: '#c084fc',
}
export const HOME_BUILDING_HEX = '#94a3b8'

/** Schlechterer von zwei Stadtzuständen (Mobilfunk und Heiminternet). */
export function worstStatus(
  a: CityStatus | undefined,
  b: CityStatus | undefined,
): { sat: number; util: number } | null {
  if (!a && !b) return null
  return {
    sat: Math.min(a?.satisfaction.total ?? 1, b?.satisfaction.total ?? 1),
    util: Math.max(a?.utilization ?? 0, b?.utilization ?? 0),
  }
}
