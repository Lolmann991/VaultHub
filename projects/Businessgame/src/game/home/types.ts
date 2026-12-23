import { START_HOME_TARIFF } from '../data/home'
import { emptyMonthStats, type CityStatus, type CustomerTable, type MonthStats } from '../customers/types'

/** Ein Heiminternet-Tarif, wie der Spieler ihn im Tarif-Editor anlegt. */
export interface HomeTariffSpec {
  name: string
  /** Grundgebühr €/Monat */
  price: number
  /** Geschwindigkeit; nur buchbar, wo die Leitung (Technik des Ortsnetzes) so schnell ist */
  speedMbit: number
  /** Festnetz-Telefon (Flat) */
  phone: boolean
  tv: boolean
  termMonths: 1 | 12 | 24
  /** Einmalige Einrichtungsgebühr je Neukunde */
  setupFee: number
  /** Router-Miete €/Monat */
  routerFee: number
  /** Rabatt €/Monat für Haushalte, die auch einen eigenen Mobilfunktarif haben */
  comboDiscount: number
}

export interface HomeTariff extends HomeTariffSpec {
  id: number
  status: 'active' | 'retired'
}

export interface HomeState {
  tariffs: HomeTariff[]
  nextTariffId: number
  customers: CustomerTable
  /** Summe Tageseinnahmen (€ × Tage) je Tarif im laufenden Monat: Grundgebühr + Router − Kombi-Rabatt */
  revenueDays: Record<number, number>
  /** Einrichtungsgebühren je Tarif im laufenden Monat */
  setupFees: Record<number, number>
  /** Summe Leitungsmiete (€ × Tage) im laufenden Monat */
  lineCostDays: number
  /** Monatseinnahmen je Tarif beim Kundenstand des letzten Tages (für die Schätzung in der Anzeige) */
  monthlyRate: Record<number, number>
  /** Lage je Stadt mit Ortsnetz */
  cities: Record<number, CityStatus>
  month: MonthStats
}

export function createHomeState(): HomeState {
  return {
    tariffs: [{ id: 1, status: 'active', ...START_HOME_TARIFF }],
    nextTariffId: 2,
    customers: {},
    revenueDays: {},
    setupFees: {},
    lineCostDays: 0,
    monthlyRate: {},
    cities: {},
    month: emptyMonthStats(),
  }
}
