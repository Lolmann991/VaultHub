import { SATISFACTION } from '../data/customers'

/**
 * Auslastung, wenn Kunden da sind, aber keine Kapazität (1000 %). Bewusst endlich: Infinity würde beim
 * Speichern als JSON zu null.
 */
export const NO_CAPACITY_LOAD = 10

function loadOf(customers: number, capacity: number): number {
  if (customers <= 0) return 0
  return capacity > 0 ? Math.min(customers / capacity, NO_CAPACITY_LOAD) : NO_CAPACITY_LOAD
}

/** Gemeinsame Lage der Rechenzentren für Mobilfunk und Heiminternet (pro Tag berechnet). */
export interface DataCenterShare {
  /** Kunden aller Sparten / Kapazität aller Rechenzentren */
  load: number
  /** Faktor für die Ziele der Städte, damit alle Sparten zusammen die Kapazität (+ Überbuchung) einhalten */
  scale: number
}

export function dataCenterShare(customers: number, targets: number, capacity: number): DataCenterShare {
  const load = loadOf(customers, capacity)
  const limit = capacity * SATISFACTION.overbooking
  const scale = targets > limit ? (targets > 0 ? limit / targets : 0) : 1
  return { load, scale }
}

/** Auslastung: Kunden der Stadt / Kapazität vor Ort, oder das Rechenzentrum, falls es stärker ausgelastet ist. */
export function utilizationOf(customers: number, capacity: number, dataCenterLoad: number): number {
  const local = loadOf(customers, capacity)
  return Math.max(local, dataCenterLoad)
}
