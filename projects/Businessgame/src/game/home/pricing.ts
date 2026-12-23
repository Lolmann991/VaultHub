import { HOME_DEMAND, HOME_MARKET_VALUE } from '../data/home'
import type { Offer } from '../mobile/pricing'
import type { HomeTariff, HomeTariffSpec } from './types'

/** Marktpreis (alles inklusive, €/Monat) eines vergleichbaren Konkurrenzangebots. */
export function homeMarketValue(
  spec: Pick<HomeTariffSpec, 'speedMbit' | 'phone' | 'tv'>,
  priceIndex = 1,
): number {
  const v = HOME_MARKET_VALUE
  const value =
    v.base +
    v.perSpeedDoubling * Math.log2(1 + spec.speedMbit / 16) +
    (spec.phone ? v.phone : 0) +
    (spec.tv ? v.tv : 0)
  return Math.round(value * priceIndex * 100) / 100
}

/**
 * Was der Kunde im Monat wirklich zahlt: Grundgebühr + Router, Einrichtung auf 24 Monate verteilt,
 * minus Kombi-Rabatt für den Anteil der Haushalte mit eigenem Mobilfunktarif.
 */
export function effectiveHomePrice(spec: HomeTariffSpec, comboShare: number, withSetup = true): number {
  const monthly = spec.price + spec.routerFee
  const discount = Math.min(spec.comboDiscount, monthly) * comboShare
  return monthly - discount + (withSetup ? spec.setupFee / HOME_DEMAND.setupAmortizeMonths : 0)
}

export function homeAttraction(spec: HomeTariffSpec, priceIndex = 1, comboShare = 0): number {
  const ratio = effectiveHomePrice(spec, comboShare) / homeMarketValue(spec, priceIndex)
  return (
    Math.exp(-HOME_DEMAND.priceElasticity * (ratio - 1)) * (HOME_DEMAND.termAttraction[spec.termMonths] ?? 1)
  )
}

/** Ist der Tarif auf dieser Leitung buchbar? */
export function bookable(spec: Pick<HomeTariffSpec, 'speedMbit'>, lineMbit: number): boolean {
  return spec.speedMbit <= lineMbit
}

/** Logit-Wahl gegen die Konkurrenz unter den auf der Leitung buchbaren aktiven Tarifen. */
export function homeOfferFor(
  tariffs: readonly HomeTariff[],
  lineMbit: number,
  priceIndex = 1,
  comboShare = 0,
): Offer {
  const active = tariffs.filter((t) => t.status === 'active' && bookable(t, lineMbit))
  const shares = new Map<number, number>()
  if (active.length === 0) return { shares, adoption: 0 }
  const a = active.map((t) => homeAttraction(t, priceIndex, comboShare))
  const sum = a.reduce((s, x) => s + x, 0)
  const max = Math.max(...a)
  active.forEach((t, i) => shares.set(t.id, a[i]! / sum))
  const own = max + HOME_DEMAND.extraTariffWeight * (sum - max)
  return { shares, adoption: (HOME_DEMAND.maxAdoption * own) / (own + HOME_DEMAND.competitorAttraction) }
}

/** Anteil der Haushalte, in denen mindestens eine Person eigener Mobilfunkkunde ist (für den Kombi-Rabatt). */
export function comboShareOf(mobileCustomers: number, population: number): number {
  if (population <= 0) return 0
  const p = Math.min(1, mobileCustomers / population)
  return 1 - (1 - p) ** HOME_DEMAND.personsPerHousehold
}
