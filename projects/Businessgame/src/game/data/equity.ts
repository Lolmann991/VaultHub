/**
 * Investoren und Börse (konzept/02-spielfunktionen.md, Abschnitt 6). Alles Startwerte fürs Balancing.
 * Firmennamen sind erfunden.
 */
import type { RegionPhase } from './regions'

export const EQUITY = {
  /** Aktien bei der Gründung (alle beim Spieler) */
  startShares: 10_000_000,
  /** Firmenwert = Anlagen × assetFactor + Ø Betriebsergebnis × profitMonths + Konto − Schulden */
  assetFactor: 0.7,
  profitMonths: 36,
  /** Über so viele Monatsabschlüsse wird das Betriebsergebnis gemittelt */
  profitAverageOver: 3,
  /** So viel muss der Spieler mindestens behalten (Kontrolle über die Firma) */
  minOwnShare: 0.51,
  /** Ab diesem Firmenwert melden sich Investoren */
  investorMinValue: 5_000_000,
  /** Abstand zwischen zwei Finanzierungsrunden (Tage) */
  roundCooldownDays: 180,
  /** Börsengang: ab diesem Firmenwert und dieser Region */
  ipoMinValue: 100_000_000,
  ipoMinPhase: 'deutschland' as RegionPhase,
  /** Wählbarer Anteil neuer Aktien am Unternehmen nach dem Börsengang */
  ipoStakes: [0.1, 0.25, 0.4],
  /** Ausgabepreis = fairer Preis × Abschlag, Bankgebühr vom Erlös */
  ipoDiscount: 0.9,
  ipoFee: 0.05,
  /** Kapitalerhöhung an der Börse: Anteil neuer Aktien, Abschlag auf den Kurs, Gebühr */
  increaseStakes: [0.05, 0.1],
  increaseDiscount: 0.95,
  increaseFee: 0.03,
  /** Aktienrückkauf: Anteil der Aktien, Aufschlag auf den Kurs */
  buybackStakes: [0.02, 0.05],
  buybackPremium: 1.05,
  /** Anteil des Betriebsergebnisses, der als Dividende an fremde Anteilseigner geht */
  payoutRatio: 0.3,
  /** Börsenstimmung: Faktor auf den fairen Kurs, monatlicher Zufallsschritt mit Rückkehr zu 1 */
  sentiment: { volatility: 0.08, meanReversion: 0.2, profitWeight: 0.5, min: 0.6, max: 1.6 },
  /** Kursverlauf: so viele Monate werden gespeichert */
  historyMonths: 60,
} as const

export interface InvestorSpec {
  id: string
  /** Anteil am Unternehmen nach dem Einstieg */
  stake: number
  /** Preis je Aktie = fairer Preis × Abschlag */
  discount: number
  /** Mindest-Firmenwert für dieses Angebot */
  minValue: number
}

export const INVESTORS: readonly InvestorSpec[] = [
  { id: 'hanseKapital', stake: 0.1, discount: 0.85, minValue: 5_000_000 },
  { id: 'weserBeteiligung', stake: 0.15, discount: 0.8, minValue: 15_000_000 },
  { id: 'nordlichtVentures', stake: 0.2, discount: 0.75, minValue: 40_000_000 },
]

export const INVESTORS_BY_ID: Readonly<Record<string, InvestorSpec>> = Object.fromEntries(
  INVESTORS.map((i) => [i.id, i]),
)
