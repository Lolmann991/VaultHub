import { CHURN, SATISFACTION } from '../data/customers'

/** Teilnoten der Zufriedenheit, jeweils 0–1 */
export interface Satisfaction {
  total: number
  /** Preis im Vergleich zum Marktpreis */
  price: number
  /** Technik: passt die Netzgeneration zum Datenvolumen? */
  speed: number
  /** Auslastung von Masten und Rechenzentren (1 = nicht überlastet) */
  congestion: number
  /** Image der Firma */
  image: number
}

export type SatisfactionFactor = 'price' | 'speed' | 'congestion' | 'image'
export const SATISFACTION_FACTORS: readonly SatisfactionFactor[] = ['price', 'speed', 'congestion', 'image']

/** Kündigungsgründe in der Monatsstatistik */
export type ChurnReason = SatisfactionFactor | 'noService' | 'other'
export const CHURN_REASONS: readonly ChurnReason[] = [
  'price',
  'speed',
  'congestion',
  'image',
  'noService',
  'other',
]

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))

/** Preisnote aus dem Verhältnis Preis / Marktpreis. */
export function priceScore(ratio: number): number {
  return clamp01(1 - SATISFACTION.pricePenalty * (ratio - SATISFACTION.priceFullUpTo))
}

/** Netzqualität bei Auslastung u (Kunden / Kapazität): 1 bis 90 %, dann schnell schlechter. */
export function congestionFactor(utilization: number): number {
  const { congestionStart: a, congestionMax: b } = SATISFACTION
  return clamp01(1 - (utilization - a) / (b - a))
}

/** Probleme (Teilnote unter der Schwelle), schlimmstes zuerst. */
export function problemsOf(s: Satisfaction): SatisfactionFactor[] {
  return SATISFACTION_FACTORS.filter((f) => s[f] < SATISFACTION.problemBelow[f]).sort(
    (a, b) => s[a] / SATISFACTION.problemBelow[a] - s[b] / SATISFACTION.problemBelow[b],
  )
}

/** Anteil der Kunden, die pro Tag wegen Unzufriedenheit kündigen (vor Laufzeit-Faktor). */
export function churnRate(satisfaction: number): number {
  return CHURN.baseDaily + CHURN.unhappyDaily * (1 - clamp01(satisfaction)) ** 2
}

/** Verteilung der Kündigungen auf die Gründe, gewichtet nach dem „Fehlbetrag“ jeder Teilnote. */
export function churnReasonWeights(s: Satisfaction): Record<ChurnReason, number> {
  const w = SATISFACTION.weights
  const d = {
    price: w.price * (1 - s.price),
    speed: w.network * (1 - s.speed),
    congestion: w.network * s.speed * (1 - s.congestion),
    image: w.image * (1 - s.image),
    noService: 0,
    other: 0.05,
  }
  const sum = d.price + d.speed + d.congestion + d.image + d.other
  for (const k of CHURN_REASONS) d[k] /= sum
  return d
}

/** Gewichteter Durchschnitt mehrerer Zufriedenheiten. */
export function averageSatisfaction(items: Iterable<[Satisfaction, number]>): Satisfaction | null {
  const acc = { total: 0, price: 0, speed: 0, congestion: 0, image: 0 }
  let weight = 0
  for (const [s, w] of items) {
    if (w <= 0) continue
    weight += w
    for (const k of Object.keys(acc) as (keyof Satisfaction)[]) acc[k] += s[k] * w
  }
  if (weight <= 0) return null
  for (const k of Object.keys(acc) as (keyof Satisfaction)[]) acc[k] /= weight
  return acc
}

/** Gesamtnote aus den Teilnoten (Gewichte siehe SATISFACTION.weights). */
export function combineSatisfaction(
  price: number,
  speed: number,
  congestion: number,
  image: number,
): Satisfaction {
  const w = SATISFACTION.weights
  const total = w.price * price + w.network * speed * congestion + w.image * image
  return { total, price, speed, congestion, image }
}
