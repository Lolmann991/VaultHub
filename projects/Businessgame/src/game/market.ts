import { COUNTRY_DATA } from './data/countries.generated'
import { COUNTRY_PRICE_INDEX } from './data/market'
import type { City } from './geo'

/** Marktlage je Land (passive Konkurrenz). Teil des Spielstands, damit Ereignisse sie ändern können. */
export interface MarketState {
  /**
   * Preisindex je ISO-Ländercode (1 = Startniveau Deutschland). Nur Abweichungen (z. B. durch Ereignisse);
   * sonst gilt der Grundwert aus der Kaufkraft des Landes (COUNTRY_DATA).
   */
  priceIndex: Record<string, number>
  /**
   * Tarifpreise je Land an die Kaufkraft anpassen: Preis im Land = Tarifpreis × Kaufkraft des Landes
   * (relativ zu Deutschland, ohne Ereignisse). Aus = überall der Preis aus dem Tarif.
   */
  regionalPricing: boolean
}

export function createMarketState(): MarketState {
  return { priceIndex: { ...COUNTRY_PRICE_INDEX }, regionalPricing: true }
}

const HOME = 'DE'

/** Faktor auf die eigenen Tarifpreise in einem Land (1 ohne Kaufkraft-Anpassung). */
export function localPriceFactor(market: MarketState, country: string): number {
  if (!market.regionalPricing) return 1
  return (COUNTRY_DATA[country]?.priceIndex ?? 1) / (COUNTRY_DATA[HOME]?.priceIndex ?? 1)
}

/**
 * Preisindex für die Nachfrage: Marktwert und eigener Preis werden beide mit dem Land skaliert, deshalb
 * reicht es, den Marktindex durch den eigenen Preisfaktor zu teilen.
 */
export function demandPriceIndex(market: MarketState, country: string): number {
  return priceIndexFor(market, country) / localPriceFactor(market, country)
}

/** ISO-Ländercode einer Stadt aus dem Bundesland-Code („DE-NI“ → „DE“, ausländische Städte: „FR“ → „FR“). */
export function countryOf(city: Pick<City, 'state'>): string {
  return city.state.slice(0, 2)
}

export function priceIndexFor(market: MarketState, country: string): number {
  return market.priceIndex[country] ?? COUNTRY_DATA[country]?.priceIndex ?? 1
}

/** Kaufkraft-Preise an- oder ausschalten */
export function setRegionalPricing<S extends { market: MarketState }>(state: S, on: boolean): S {
  return { ...state, market: { ...state.market, regionalPricing: on } }
}
