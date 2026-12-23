import type { TFunction } from 'i18next'
import { HOME_TECH } from '../../../game/data/home'
import type { MastGeneration } from '../../../game/data/network'
import type { HomeTariffSpec } from '../../../game/home/types'
import { HOME_COUNTRY } from '../../../game/data/regions'
import { priceIndexFor } from '../../../game/market'
import type { MobileTariffSpec } from '../../../game/mobile/types'
import { useGameStore } from '../../../store/gameStore'

/** Beste Netzgeneration im eigenen Netz (für Bewertung der Tarife). */
export function useNetworkGeneration(): MastGeneration {
  return useGameStore((s) => {
    const order: MastGeneration[] = ['2G', '3G', '4G', '5G']
    let best = 0
    for (const g of Object.values(s.game.network.derived.cityGeneration))
      best = Math.max(best, order.indexOf(g))
    return order[best]!
  })
}

/** Preisindex des Heimatmarkts (Startland) für die Tarif-Bewertung. */
export function useHomePriceIndex(): number {
  return useGameStore((s) => priceIndexFor(s.game.market, HOME_COUNTRY))
}

/** Farbe für „Preis im Vergleich zum Marktwert“. */
export function priceColor(ratio: number): string {
  if (ratio <= 0.9) return 'text-emerald-300'
  if (ratio <= 1.1) return 'text-slate-300'
  if (ratio <= 1.3) return 'text-amber-300'
  return 'text-red-300'
}

/** Kurzbeschreibung, z. B. „1 GB · 300 Min. · 100 SMS · bis 2G · 24 Mon.“ */
export function tariffSummary(t: TFunction, s: MobileTariffSpec): string {
  return [
    s.dataGb === 'unlimited' ? t('tariffs.unlimitedData') : `${String(s.dataGb).replace('.', ',')} GB`,
    s.minutes === 'flat' ? t('tariffs.minutesFlat') : t('tariffs.minutes', { n: s.minutes }),
    s.sms === 'flat' ? t('tariffs.smsFlat') : t('tariffs.sms', { n: s.sms }),
    t('tariffs.upTo', { gen: s.maxGeneration }),
    s.kind === 'prepaid' ? t('tariffs.noTerm') : t('tariffs.term', { n: s.termMonths }),
  ].join(' · ')
}

/**
 * Schnellste Leitung im eigenen Heiminternet (Mbit/s). Ohne Ortsnetz: die schnellste verfügbare Technik,
 * damit der Editor trotzdem eine Bewertung zeigen kann.
 */
export function useBestLineMbit(): number {
  return useGameStore((s) => {
    const online = new Set(s.game.network.derived.onlineHomes)
    let best = 0
    for (const h of s.game.network.homes)
      if (online.has(h.id)) best = Math.max(best, HOME_TECH[h.technology].speedMbit)
    if (best > 0) return best
    for (const tech of s.game.network.tech.homeTechs) best = Math.max(best, HOME_TECH[tech].speedMbit)
    return best
  })
}

const euro = (x: number) => x.toFixed(2).replace('.', ',') + ' €'

/** Kurzbeschreibung, z. B. „16 Mbit/s · Telefon · 24 Mon. · Router 4,99 €“ */
export function homeTariffSummary(t: TFunction, s: HomeTariffSpec): string {
  return [
    `${s.speedMbit} Mbit/s`,
    s.phone ? t('homeTariffs.phone') : null,
    s.tv ? t('homeTariffs.tv') : null,
    s.termMonths === 1 ? t('tariffs.noTerm') : t('tariffs.term', { n: s.termMonths }),
    s.routerFee > 0 ? t('homeTariffs.router', { price: euro(s.routerFee) }) : null,
    s.setupFee > 0 ? t('homeTariffs.setup', { price: euro(s.setupFee) }) : null,
    s.comboDiscount > 0 ? t('homeTariffs.combo', { price: euro(s.comboDiscount) }) : null,
  ]
    .filter(Boolean)
    .join(' · ')
}
