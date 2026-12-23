/**
 * Passive Konkurrenz: Marktpreise je Land (konzept/02-spielfunktionen.md, Abschnitt 5.3).
 * Der Preisindex skaliert den Marktwert aller Tarife. Ereignisse (Meilenstein 12) können ihn ändern.
 */
import type { MobileTariffSpec } from '../mobile/types'

export const COUNTRY_PRICE_INDEX: Record<string, number> = {
  DE: 1,
}

/** Typische Konkurrenz-Angebote zur Anzeige in der Kunden-App */
export const REFERENCE_OFFERS: { key: string; spec: Omit<MobileTariffSpec, 'name' | 'price'> }[] = [
  {
    key: 'voice',
    spec: { kind: 'contract', dataGb: 0, minutes: 300, sms: 100, maxGeneration: '2G', termMonths: 24 },
  },
  {
    key: 'starter',
    spec: { kind: 'contract', dataGb: 1, minutes: 300, sms: 100, maxGeneration: '4G', termMonths: 24 },
  },
  {
    key: 'smart',
    spec: { kind: 'contract', dataGb: 20, minutes: 'flat', sms: 'flat', maxGeneration: '4G', termMonths: 24 },
  },
  {
    key: 'unlimited',
    spec: {
      kind: 'contract',
      dataGb: 'unlimited',
      minutes: 'flat',
      sms: 'flat',
      maxGeneration: '5G',
      termMonths: 24,
    },
  },
]
