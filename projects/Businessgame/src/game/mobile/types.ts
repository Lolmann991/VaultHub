import type { MastGeneration } from '../data/network'
import { START_TARIFF } from '../data/tariffs'
import { emptyMonthStats, type CityStatus, type CustomerTable, type MonthStats } from '../customers/types'

export type TariffKind = 'contract' | 'prepaid'

/** Ein Mobilfunktarif, wie der Spieler ihn im Tarif-Editor anlegt. */
export interface MobileTariffSpec {
  name: string
  kind: TariffKind
  /** €/Monat (Prepaid: durchschnittliche Aufladung pro Monat) */
  price: number
  dataGb: number | 'unlimited'
  minutes: number | 'flat'
  sms: number | 'flat'
  /** Höchste Netzgeneration, die der Tarif nutzen darf */
  maxGeneration: MastGeneration
  /** Laufzeit in Monaten (Prepaid immer 1) */
  termMonths: 1 | 12 | 24
}

export interface MobileTariff extends MobileTariffSpec {
  id: number
  /** Eingestellte Tarife gewinnen keine Neukunden mehr; Bestandskunden wechseln nach und nach */
  status: 'active' | 'retired'
}

export interface MobileState {
  tariffs: MobileTariff[]
  nextTariffId: number
  /** Kunden je Stadt-ID und Tarif-ID */
  customers: CustomerTable
  /**
   * Summe Kunden × Tage je Tarif im laufenden Monat (für anteilige Abrechnung), gewichtet mit dem
   * Preisfaktor des Landes (Kaufkraft-Preise, siehe market.localPriceFactor)
   */
  customerDays: Record<number, number>
  /** Monatseinnahmen je Tarif beim heutigen Kundenstand (für die Anzeige) */
  monthlyRate: Record<number, number>
  /** Lage je versorgter Stadt (täglich aktualisiert) */
  cities: Record<number, CityStatus>
  /** Kundenbewegung im laufenden Monat */
  month: MonthStats
}

export function createMobileState(): MobileState {
  return {
    tariffs: [{ id: 1, status: 'active', ...START_TARIFF }],
    nextTariffId: 2,
    customers: {},
    customerDays: {},
    monthlyRate: {},
    cities: {},
    month: emptyMonthStats(),
  }
}
