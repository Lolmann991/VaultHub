import { BALANCING } from './data/balancing'

const MS_PER_DAY = 86_400_000

export interface GameDate {
  year: number
  /** 1–12 */
  month: number
  /** 1–31 */
  day: number
}

/** Wandelt den Spieltag (0 = 1. Januar des Startjahres) in ein Kalenderdatum um. */
export function dayToDate(dayIndex: number): GameDate {
  const d = new Date(Date.UTC(BALANCING.startYear, 0, 1) + dayIndex * MS_PER_DAY)
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() }
}

/** true, wenn mit diesem Spieltag ein neuer Monat beginnt. */
export function isFirstOfMonth(dayIndex: number): boolean {
  return dayToDate(dayIndex).day === 1
}

/** Anzahl der Tage im Monat, in dem der Spieltag liegt. */
export function daysInMonthOf(dayIndex: number): number {
  const d = dayToDate(dayIndex)
  return new Date(Date.UTC(d.year, d.month, 0)).getUTCDate()
}
