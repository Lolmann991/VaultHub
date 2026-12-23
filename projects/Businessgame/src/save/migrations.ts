import { createAutomationState } from '../game/automation'
import { createFinanceState } from '../game/banking/types'
import { dayToDate } from '../game/calendar'
import { createEquityState } from '../game/equity'
import { createRegionState } from '../game/regions'
import { createEventsState } from '../game/events'
import { createMarketingState } from '../game/marketing'
import { createPartnerState } from '../game/partners'
import { DEFAULT_COMPANY_NAME } from '../game/data/company'
import { REGION_PHASES } from '../game/data/regions'
import { techOf } from '../game/network/tech'
import { createResearchState } from '../game/research'
import { SAVE_VERSION, type GameState } from '../game/state'

/** Ein Spielstand vor der Migration: Struktur unbekannt, nur `saveVersion` ist sicher eine Zahl. */
type RawState = Record<string, unknown> & { saveVersion: number }

/**
 * Migrationen: Schlüssel = alte Version, Ergebnis = Stand der nächsten Version.
 * Bei jeder Formatänderung SAVE_VERSION erhöhen und hier eine Migration ergänzen – nie alte löschen.
 */
export const MIGRATIONS: Record<number, (s: RawState) => RawState> = {
  // v1 (Meilenstein 7) → v2 (Meilenstein 8): Firmenname
  1: (s) => ({ ...s, saveVersion: 2, companyName: DEFAULT_COMPANY_NAME }),
  // v2 (Meilenstein 8) → v3 (Meilenstein 9): Forschung, Technikstand im Netz, Mast-Aufrüstung
  2: (s) => {
    const net = s.network as { masts: object[]; dataCenters: { level: number }[] }
    // Rechenzentren über Stufe 3 gab es schon ohne Forschung: die nötigen Forschungen gelten als erledigt
    const maxLevel = Math.max(0, ...net.dataCenters.map((d) => d.level))
    const done = [...(maxLevel >= 4 ? ['dataCenter4'] : []), ...(maxLevel >= 5 ? ['dataCenter5'] : [])]
    return {
      ...s,
      saveVersion: 3,
      research: { ...createResearchState(), done },
      network: {
        ...net,
        masts: net.masts.map((m) => ({ ...m, upgrade: null })),
        tech: techOf(done),
      },
    }
  },
  // v3 (Meilenstein 9) → v4 (Meilenstein 10): Kredite und Fördermittel, Restschuld im Monatsbericht
  3: (s) => ({
    ...s,
    saveVersion: 4,
    finance: createFinanceState(dayToDate(s.day as number).year),
    reports: (s.reports as object[]).map((r) => ({ ...r, debt: 0 })),
  }),
  // v4 (Meilenstein 10) → v5 (Meilenstein 11): Spielphasen/Regionen (bisher immer Niedersachsen)
  4: (s) => ({ ...s, saveVersion: 5, regions: createRegionState() }),
  // v5 (Meilenstein 11) → v6 (Meilenstein 12): Partner, Marketing, Ereignisse, Satelliten, 5G-Lizenz,
  // Sonderfördertöpfe. Wer 5G schon erforscht hat, bekommt die Frequenzlizenz geschenkt.
  5: (s) => {
    const done = (s.research as { done: string[] }).done
    const licenses = done.includes('mobile5g') ? ['5G'] : []
    const net = s.network as { derived: object }
    return {
      ...s,
      saveVersion: 6,
      partners: createPartnerState(),
      marketing: createMarketingState(),
      events: { ...createEventsState(), licenses, lastDay: s.day as number },
      finance: { ...(s.finance as object), subsidyBonus: { broadband: 0, mobile: 0 } },
      network: {
        ...net,
        satellites: [],
        tech: techOf(done, { licenses }),
        derived: { ...net.derived, onlineSatellites: [], satelliteSurface: 0 },
      },
    }
  },
  // v6 (Meilenstein 12) → v7 (Meilenstein 13): Auslandsausbau und Upgrade-Automatik (vorher nicht erforschbar)
  6: (s) => {
    const net = s.network as { tech: object; derived: object }
    return {
      ...s,
      saveVersion: 7,
      automation: createAutomationState(),
      network: {
        ...net,
        abroad: [],
        tech: { ...net.tech, features: [] },
        derived: { ...net.derived, managedHomes: {} },
      },
    }
  },
  // v7 (Meilenstein 13) → v8 (Meilenstein 14): Anteile/Börse, Sieg, Kaufkraft-Preise, Monatsrate je Tarif
  7: (s) => ({
    ...s,
    saveVersion: 8,
    equity: createEquityState(),
    victory: null,
    market: { ...(s.market as object), regionalPricing: true },
    mobile: { ...(s.mobile as object), monthlyRate: {} },
  }),
}

/** Bringt einen Spielstand Schritt für Schritt auf SAVE_VERSION. Wirft bei fehlender Migration. */
export function migrateState(raw: RawState): RawState {
  let s = raw
  while (s.saveVersion < SAVE_VERSION) {
    const step = MIGRATIONS[s.saveVersion]
    if (!step) throw new Error(`Keine Migration für Version ${s.saveVersion}`)
    const next = step(s)
    if (next.saveVersion !== s.saveVersion + 1) throw new Error('Migration muss die Version um 1 erhöhen')
    s = next
  }
  return s
}

const isObj = (x: unknown): x is Record<string, unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x)
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)

/** Grobe Prüfung der Struktur nach der Migration, damit ein kaputter Import nicht das Spiel abstürzen lässt. */
export function isGameState(x: unknown): x is GameState {
  if (!isObj(x)) return false
  const nums = ['saveVersion', 'seed', 'rng', 'day', 'money', 'monthsInRed', 'nextMessageId', 'image']
  if (!nums.every((k) => isNum(x[k]))) return false
  if (x.saveVersion !== SAVE_VERSION || typeof x.companyName !== 'string') return false
  if (x.status !== 'running' && x.status !== 'bankrupt') return false
  if (!isObj(x.ledger) || !Array.isArray(x.reports) || !Array.isArray(x.messages)) return false
  const net = x.network
  if (!isObj(net) || !isObj(net.derived) || !isNum(net.nextId)) return false
  const lists = ['masts', 'nodes', 'dataCenters', 'cables', 'homes', 'satellites', 'abroad']
  if (!lists.every((k) => Array.isArray(net[k]))) return false
  for (const seg of [x.mobile, x.home]) {
    if (!isObj(seg) || !Array.isArray(seg.tariffs) || !isObj(seg.customers) || !isObj(seg.cities))
      return false
    if (!isObj(seg.month)) return false
  }
  if (!isObj(net.tech) || !Array.isArray(net.tech.mastGenerations) || !Array.isArray(net.tech.features))
    return false
  const a = x.automation
  if (!isObj(a) || !isObj(a.upgrade) || !isNum(a.abroadDue) || !isNum(a.upgradeDue)) return false
  const r = x.research
  if (
    !isObj(r) ||
    !isNum(r.budget) ||
    !Array.isArray(r.queue) ||
    !Array.isArray(r.done) ||
    !isObj(r.progress)
  )
    return false
  const reg = x.regions
  if (!isObj(reg) || typeof reg.phase !== 'string' || !isObj(reg.unlockedDay)) return false
  if (!(REGION_PHASES as readonly string[]).includes(reg.phase)) return false
  const f = x.finance
  if (!isObj(f) || !isNum(f.nextId) || !Array.isArray(f.loans) || !Array.isArray(f.grants)) return false
  if (!isObj(f.subsidyUsed) || !isObj(f.subsidyBonus) || !isNum(f.subsidyYear)) return false
  const p = x.partners
  if (!isObj(p) || !Array.isArray(p.contracts)) return false
  const m = x.marketing
  if (!isObj(m) || !isNum(m.nextId) || !Array.isArray(m.campaigns)) return false
  const e = x.events
  if (!isObj(e) || !isNum(e.nextId) || !Array.isArray(e.history) || !Array.isArray(e.modifiers)) return false
  if (!isObj(e.growth) || !Array.isArray(e.licenses) || !isNum(e.nextAuctionDay)) return false
  const q = x.equity
  if (!isObj(q) || !isNum(q.totalShares) || !isNum(q.ownShares) || !isNum(q.sentiment)) return false
  if (!Array.isArray(q.holders) || !Array.isArray(q.priceHistory) || typeof q.listed !== 'boolean')
    return false
  if (x.victory !== null && !(isObj(x.victory) && isNum(x.victory.day) && isObj(x.victory.stats)))
    return false
  return isObj(x.market) && isObj(x.market.priceIndex) && typeof x.market.regionalPricing === 'boolean'
}
