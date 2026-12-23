import { MAST_GENERATIONS, type MastGeneration } from '../data/network'
import { DEMAND, MARKET_VALUE } from '../data/tariffs'
import type { MobileTariff, MobileTariffSpec } from './types'

export const GEN_ORDER = MAST_GENERATIONS

/** Was der Kunde tatsächlich bekommt: das Schwächere aus Tarif-Grenze und Netz vor Ort. */
export function effectiveGeneration(tariffMax: MastGeneration, network: MastGeneration): MastGeneration {
  return GEN_ORDER[Math.min(GEN_ORDER.indexOf(tariffMax), GEN_ORDER.indexOf(network))]!
}

const log2p = (x: number) => Math.log2(1 + x)

/**
 * Marktpreis in €/Monat: so viel kostet ein vergleichbares Angebot der Konkurrenz bei diesem Netz.
 * `priceIndex` ist das Preisniveau des Landes (1 = Deutschland zum Start).
 */
export function marketValue(spec: MobileTariffSpec, network: MastGeneration, priceIndex = 1): number {
  const v = MARKET_VALUE
  const minutes = spec.minutes === 'flat' ? v.minutesFlat : v.minutesPerLog2 * log2p(spec.minutes / 100)
  const sms = spec.sms === 'flat' ? v.smsFlat : v.smsPerLog2 * log2p(spec.sms / 100)
  const gb = spec.dataGb === 'unlimited' ? v.unlimitedAsGb : spec.dataGb
  const data = v.dataPerLog2 * log2p(gb) * v.dataSpeedFactor[effectiveGeneration(spec.maxGeneration, network)]
  return Math.round((v.base + minutes + sms + data) * priceIndex * 100) / 100
}

/** Attraktivität eines Tarifs (1 = so gut wie das Konkurrenzangebot zum Marktpreis). */
export function attraction(spec: MobileTariffSpec, network: MastGeneration, priceIndex = 1): number {
  const value = marketValue(spec, network, priceIndex)
  const priceRatio = spec.price / value
  let a = Math.exp(-DEMAND.priceElasticity * (priceRatio - 1))
  if (spec.kind === 'prepaid') a *= DEMAND.prepaidAttraction
  a *= DEMAND.termAttraction[spec.termMonths] ?? 1
  return a
}

export interface Offer {
  /** Anteil jedes aktiven Tarifs an den eigenen Kunden (Summe = 1) */
  shares: Map<number, number>
  /** Anteil der erreichbaren Einwohner, die Kunde werden wollen */
  adoption: number
}

/** Wie gut kommt das gesamte Tarif-Angebot bei einer Netzgeneration an? (Logit-Wahl gegen die Konkurrenz) */
export function offerFor(tariffs: readonly MobileTariff[], network: MastGeneration, priceIndex = 1): Offer {
  const active = tariffs.filter((t) => t.status === 'active')
  const shares = new Map<number, number>()
  if (active.length === 0) return { shares, adoption: 0 }
  const a = active.map((t) => attraction(t, network, priceIndex))
  const sum = a.reduce((s, x) => s + x, 0)
  const max = Math.max(...a)
  active.forEach((t, i) => shares.set(t.id, a[i]! / sum))
  // Mehr Tarife = etwas mehr Auswahl, aber zehn gleiche Tarife verzehnfachen die Nachfrage nicht
  const own = max + DEMAND.extraTariffWeight * (sum - max)
  return { shares, adoption: (DEMAND.maxAdoption * own) / (own + DEMAND.competitorAttraction) }
}
