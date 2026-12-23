import { createFinanceState, type FinanceState } from './banking/types'
import { BALANCING } from './data/balancing'
import { cleanCompanyName, DEFAULT_COMPANY_NAME } from './data/company'
import { IMAGE } from './data/customers'
import type { Ledger } from './finance'
import { createMarketState, type MarketState } from './market'
import { createHomeState, type HomeState } from './home/types'
import type { GameMessage } from './messages'
import { createMobileState, type MobileState } from './mobile/types'
import { createNetworkState, type NetworkState } from './network/types'
import { createResearchState, type ResearchState } from './research'
import { createRegionState, type RegionState } from './regions'
import { createEventsState, type EventsState } from './events'
import { createMarketingState, type MarketingState } from './marketing'
import { createPartnerState, type PartnerState } from './partners'
import { createRng, type RngState } from './rng'
import { createAutomationState, type AutomationState } from './automation'
import { createEquityState, type EquityState } from './equity'
import type { VictoryState } from './victory'

/**
 * Version des Spielstand-Formats. Bei jeder Änderung an GameState erhöhen und in
 * `src/save/migrations.ts` eine Migration von der Vorversion ergänzen.
 */
export const SAVE_VERSION = 8

/**
 * Der komplette Spielzustand. Muss JSON-serialisierbar bleiben (für Speichern/Export).
 */
export interface GameState {
  /** Version des Datenformats, für Migrationen beim Laden. */
  saveVersion: number
  /** Vom Spieler gewählter (fiktiver) Firmenname */
  companyName: string
  seed: number
  rng: RngState
  /** Vergangene Spieltage seit Spielstart. */
  day: number
  /** Kontostand in Euro. */
  money: number
  status: 'running' | 'bankrupt'
  /** Monatsabschlüsse in Folge mit negativem Kontostand. */
  monthsInRed: number
  /** Buchungen des laufenden Monats. */
  ledger: Ledger
  /** Abgeschlossene Monate (ältester zuerst). */
  reports: MonthlyReport[]
  messages: GameMessage[]
  nextMessageId: number
  /** Mobilfunknetz: Masten, Knoten, Rechenzentren, Kabel, Kunden */
  network: NetworkState
  /** Mobilfunktarife und Kunden */
  mobile: MobileState
  /** Heiminternet-Tarife und Kunden (die Ortsnetze selbst liegen in network.homes) */
  home: HomeState
  /** Marktpreise der passiven Konkurrenz je Land */
  market: MarketState
  /** Image der Firma (0–1), folgt langsam der Zufriedenheit; Marketing hebt es später an */
  image: number
  /** Forschungsabteilung (Technik-Wirkung steht abgeleitet in network.tech) */
  research: ResearchState
  /** Kredite und Fördermittel (Buchungen selbst laufen über ledger) */
  finance: FinanceState
  /** Spielphase (Niedersachsen → Deutschland → Europa → Welt) */
  regions: RegionState
  /** Partnerfirmen unter Vertrag (Boni wirken über network.tech) */
  partners: PartnerState
  /** Marketing-Kampagnen */
  marketing: MarketingState
  /** Zufallsereignisse, laufende Wirkungen, Bevölkerungsänderungen, Frequenzlizenzen */
  events: EventsState
  /** Upgrade-Automatik und Kosten des Auslandsausbaus (die Länder selbst liegen in network.abroad) */
  automation: AutomationState
  /** Anteile, Investoren, Börse */
  equity: EquityState
  /** Gewonnen (Welt versorgt): Tag und Statistik; danach Endlosspiel. null = noch nicht */
  victory: VictoryState | null
}

export interface MonthlyReport {
  year: number
  /** 1–12 */
  month: number
  ledger: Ledger
  income: number
  expenses: number
  net: number
  /** Kontostand am Monatsende */
  balance: number
  /** Monate in Folge im Minus, nach diesem Abschluss */
  monthsInRed: number
  /** Kundenbewegung im Monat: Mobilfunk */
  customers: SegmentReport
  /** Kundenbewegung im Monat: Heiminternet */
  homeCustomers: SegmentReport
  /** Restschuld aller Kredite am Monatsende */
  debt: number
}

export interface SegmentReport {
  total: number
  gained: number
  lost: number
  /** Durchschnittliche Zufriedenheit (0–1), null ohne Kunden */
  satisfaction: number | null
}

export function createInitialState(seed: number, companyName = DEFAULT_COMPANY_NAME): GameState {
  return {
    saveVersion: SAVE_VERSION,
    companyName: cleanCompanyName(companyName),
    seed,
    rng: createRng(seed),
    day: 0,
    money: BALANCING.startMoney,
    status: 'running',
    monthsInRed: 0,
    ledger: {},
    reports: [],
    messages: [],
    nextMessageId: 1,
    network: createNetworkState(),
    mobile: createMobileState(),
    home: createHomeState(),
    market: createMarketState(),
    image: IMAGE.start,
    research: createResearchState(),
    finance: createFinanceState(BALANCING.startYear),
    regions: createRegionState(),
    partners: createPartnerState(),
    marketing: createMarketingState(),
    events: createEventsState(),
    automation: createAutomationState(),
    equity: createEquityState(),
    victory: null,
  }
}
