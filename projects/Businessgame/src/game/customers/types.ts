import type { ChurnReason, Satisfaction } from './satisfaction'

/** Lage einer versorgten Stadt für eine Sparte (täglich aktualisiert) */
export interface CityStatus {
  satisfaction: Satisfaction
  /** Kunden / Kapazität (Mast vor Ort oder Rechenzentrum, das Höhere zählt) */
  utilization: number
}

/** Kundenbewegung im laufenden Monat */
export interface MonthStats {
  /** Neukunden (ohne Wechsel zwischen eigenen Tarifen) */
  gained: number
  /** Kündigungen je Grund */
  lost: Partial<Record<ChurnReason, number>>
  /** Wechsel zwischen eigenen Tarifen */
  switched: number
}

export function emptyMonthStats(): MonthStats {
  return { gained: 0, lost: {}, switched: 0 }
}

export function monthLostTotal(month: MonthStats): number {
  return Object.values(month.lost).reduce((s, n) => s + (n ?? 0), 0)
}

/** Kunden je Stadt-ID und Tarif-ID */
export type CustomerTable = Record<number, Record<number, number>>

export function totalCustomers(table: CustomerTable): number {
  let n = 0
  for (const perTariff of Object.values(table)) for (const c of Object.values(perTariff)) n += c
  return n
}

export function cityCustomers(table: CustomerTable, cityId: number): number {
  return Object.values(table[cityId] ?? {}).reduce((s, n) => s + n, 0)
}

export function tariffTotal(table: CustomerTable, tariffId: number): number {
  let n = 0
  for (const perTariff of Object.values(table)) n += perTariff[tariffId] ?? 0
  return n
}
