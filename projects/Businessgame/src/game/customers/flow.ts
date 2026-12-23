import { churnRate, churnReasonWeights, type ChurnReason, type Satisfaction } from './satisfaction'
import type { MonthStats } from './types'

/** Unter so vielen Kunden wird ein schrumpfender Tarif in einer Stadt ausgebucht */
const MIN_CUSTOMERS = 0.5

export interface FlowRow {
  tariffId: number
  /** Kunden heute */
  current: number
  /** Gewünschte Kunden (Ziel der Stadt × Anteil des Tarifs) */
  target: number
  sat: Satisfaction
  /** Laufzeit-Faktor für Kündigungen (lange Laufzeit = weniger) */
  termFactor: number
}

export interface FlowParams {
  /** Anteil der Lücke zum Ziel, der pro Tag als Neukunden dazukommt */
  dailyGrowth: number
  /** Anteil der Überzahl, der pro Tag abwandert (vor Laufzeit-Faktor) */
  dailyChurn: number
  /** Ohne Netz: Faktor statt Laufzeit-Faktor (Sonderkündigung) */
  noServiceChurnFactor: number
}

export interface FlowResult {
  /** Kunden je Tarif nach dem Tag */
  after: Record<number, number>
  /** Neukunden je Tarif (ohne Wechsel) */
  gains: Record<number, number>
}

/** Anteil nach `days` Tagen, wenn pro Tag der Anteil `rate` wirkt (bei einem Tag genau `rate`). */
function overDays(rate: number, days: number): number {
  return days === 1 ? rate : 1 - (1 - Math.min(1, rate)) ** days
}

/**
 * Rollierende Aktualisierung: Bei sehr vielen Städten rechnet jede Stadt nur alle `every` Tage (dann für `every`
 * Tage auf einmal). Bis `perDay` Städte gilt `every = 1`, also täglich wie bisher.
 */
export function rotationEvery(cityCount: number, perDay: number): number {
  return Math.max(1, Math.ceil(cityCount / perDay))
}

/** Ist die Stadt heute mit der vollen Rechnung dran? */
export function isRotationDay(cityId: number, day: number | undefined, every: number): boolean {
  return every <= 1 || day === undefined || (cityId + day) % every === 0
}

/**
 * Kundenbewegung in einer Stadt (für eine Sparte) über `days` Tage (normal einer). Schreibt die Monatsstatistik in `month`.
 * 1. Kündigungen nach Zufriedenheit plus Abwanderung aus Tarifen über ihrem Ziel.
 * 2. Wer einen Tarif verlässt, weil er nicht mehr passt, wechselt zuerst in eigene Tarife mit Bedarf.
 * 3. Neukunden schließen langsam die Lücke zum Ziel, insgesamt nur bis zum Ziel der Stadt (`want`).
 */
export function flowCity(
  rows: readonly FlowRow[],
  want: number,
  noService: boolean,
  params: FlowParams,
  month: MonthStats,
  days = 1,
): FlowResult {
  const addLost = (reason: ChurnReason, n: number) => {
    if (n > 0) month.lost[reason] = (month.lost[reason] ?? 0) + n
  }
  const losses = rows.map((r) => {
    const satLoss = noService ? 0 : r.current * overDays(churnRate(r.sat.total) * r.termFactor, days)
    const moveFactor = noService ? params.noServiceChurnFactor : r.termFactor
    const moveRaw = Math.max(0, r.current - r.target) * overDays(params.dailyChurn * moveFactor, days)
    const loss = Math.min(r.current, satLoss + moveRaw)
    return { loss, move: loss - Math.min(loss, satLoss) }
  })

  const moveSum = noService ? 0 : losses.reduce((s, l) => s + l.move, 0)
  const gaps = rows.map((r, i) => Math.max(0, r.target - (r.current - losses[i]!.loss)))
  const gapSum = gaps.reduce((s, g) => s + g, 0)
  const switched = Math.min(moveSum, gapSum)
  const transferIn = gaps.map((g) => (gapSum > 0 ? (switched * g) / gapSum : 0))
  const growth = overDays(params.dailyGrowth, days)
  const grows = rows.map((r, i) => Math.max(0, r.target - r.current - transferIn[i]!) * growth)
  const kept = rows.reduce((s, r, i) => s + r.current - losses[i]!.loss + transferIn[i]!, 0)
  const growSum = grows.reduce((s, g) => s + g, 0)
  const scale = growSum > 0 ? Math.min(1, Math.max(0, want - kept) / growSum) : 0

  const after: Record<number, number> = {}
  const gains: Record<number, number> = {}
  const moveKeep = moveSum > 0 ? 1 - switched / moveSum : 1
  month.switched += switched
  rows.forEach((r, i) => {
    const { loss, move } = losses[i]!
    const gain = grows[i]! * scale
    if (gain > 0) gains[r.tariffId] = gain
    month.gained += gain
    const next = r.current - loss + transferIn[i]! + gain
    if (next >= MIN_CUSTOMERS || gain > 0) after[r.tariffId] = next
    else if (next > 0) addLost(noService ? 'noService' : 'other', next)
    if (loss <= 0) return
    if (noService) return addLost('noService', loss)
    // Kündigungsgründe (Wechsel zu eigenen Tarifen ausgenommen)
    const lost = loss - move * (1 - moveKeep)
    const w = churnReasonWeights(r.sat)
    for (const reason of Object.keys(w) as ChurnReason[]) addLost(reason, lost * w[reason])
  })
  return { after, gains }
}
