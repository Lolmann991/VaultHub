import { SATISFACTION } from '../data/customers'
import type { MastGeneration } from '../data/network'
import { MARKET_VALUE } from '../data/tariffs'
import { combineSatisfaction, priceScore, type Satisfaction } from '../customers/satisfaction'
import { effectiveGeneration, marketValue } from './pricing'
import type { MobileTariffSpec } from './types'

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const log2p = (x: number) => Math.log2(1 + x)

/** Wie gut passt die Netzgeneration zum Datenhunger des Tarifs? (Telefonie-Tarife sind auch mit 2G zufrieden.) */
export function speedScore(
  spec: Pick<MobileTariffSpec, 'dataGb' | 'maxGeneration'>,
  network: MastGeneration,
): number {
  const gb = spec.dataGb === 'unlimited' ? MARKET_VALUE.unlimitedAsGb : spec.dataGb
  const need = Math.min(1, log2p(gb) / log2p(SATISFACTION.fullDataNeedGb))
  const f = MARKET_VALUE.dataSpeedFactor
  const quality = f[effectiveGeneration(spec.maxGeneration, network)] / f['5G']
  return clamp01(1 - need * (1 - quality))
}

export function satisfactionOf(
  spec: MobileTariffSpec,
  network: MastGeneration,
  priceIndex: number,
  congestion: number,
  image: number,
): Satisfaction {
  const value = marketValue(spec, network, priceIndex)
  const price = value > 0 ? priceScore(spec.price / value) : spec.price > 0 ? 0 : 1
  return combineSatisfaction(price, speedScore(spec, network), congestion, image)
}
