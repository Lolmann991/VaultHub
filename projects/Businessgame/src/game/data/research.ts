/**
 * Technologiebaum (konzept/02-spielfunktionen.md, Abschnitt 7). Kosten in Euro: So viel muss die
 * Forschungsabteilung über ihr Monatsbudget in ein Projekt stecken. Alles Startwerte fürs Balancing.
 */
import { ABROAD } from './automation'
import type { HomeTech } from './home'
import type { MastGeneration } from './network'
import type { RegionPhase } from './regions'
import type { SatelliteModel } from './satellites'

export const RESEARCH_BRANCHES = ['mobile', 'fixed', 'efficiency', 'satellite', 'automation'] as const
export type ResearchBranch = (typeof RESEARCH_BRANCHES)[number]

/** Was eine abgeschlossene Forschung bewirkt (mehrere Effekte gleicher Art multiplizieren sich). */
export type ResearchEffect =
  | { kind: 'mastGeneration'; generation: MastGeneration }
  | { kind: 'homeTech'; tech: HomeTech }
  | { kind: 'dataCenterLevel'; level: number }
  /** Faktor auf die Kapazität aller Masten */
  | { kind: 'mastCapacity'; factor: number }
  /** Faktor auf die Kabelkosten je km */
  | { kind: 'cableCost'; factor: number }
  /** Faktor auf alle Bauzeiten */
  | { kind: 'buildTime'; factor: number }
  /** Faktor auf alle monatlichen Wartungs- und Stromkosten */
  | { kind: 'maintenance'; factor: number }
  /** Satelliten-Modell baubar */
  | { kind: 'satellite'; model: SatelliteModel }
  /** Automatik: Auslandsausbau bzw. Upgrade-Automatik */
  | { kind: 'feature'; feature: AutomationFeature }

export type AutomationFeature = 'autoAbroad' | 'autoUpgrade'

export interface ResearchSpec {
  id: string
  branch: ResearchBranch
  /** Spalte im Baum (1 = Anfang des Zweigs) */
  tier: number
  cost: number
  requires: readonly string[]
  effects: readonly ResearchEffect[]
  /** Noch nicht spielbar: kommt mit diesem Meilenstein */
  comingIn?: number
  /** Erst ab dieser Spielphase erforschbar */
  minPhase?: RegionPhase
}

export const RESEARCH: readonly ResearchSpec[] = [
  // Mobilfunk
  {
    id: 'mobile3g',
    branch: 'mobile',
    tier: 1,
    cost: 400_000,
    requires: [],
    effects: [{ kind: 'mastGeneration', generation: '3G' }],
  },
  {
    id: 'mobile4g',
    branch: 'mobile',
    tier: 2,
    cost: 1_200_000,
    requires: ['mobile3g'],
    effects: [{ kind: 'mastGeneration', generation: '4G' }],
  },
  {
    id: 'mobile5g',
    branch: 'mobile',
    tier: 3,
    cost: 3_000_000,
    requires: ['mobile4g'],
    effects: [{ kind: 'mastGeneration', generation: '5G' }],
  },
  {
    id: 'sectorAntennas',
    branch: 'mobile',
    tier: 2,
    cost: 350_000,
    requires: ['mobile3g'],
    effects: [{ kind: 'mastCapacity', factor: 1.25 }],
  },
  {
    id: 'massiveMimo',
    branch: 'mobile',
    tier: 3,
    cost: 1_500_000,
    requires: ['mobile4g', 'sectorAntennas'],
    effects: [{ kind: 'mastCapacity', factor: 1.2 }],
  },
  // Festnetz
  {
    id: 'vdsl',
    branch: 'fixed',
    tier: 1,
    cost: 300_000,
    requires: [],
    effects: [{ kind: 'homeTech', tech: 'vdsl' }],
  },
  {
    id: 'cable',
    branch: 'fixed',
    tier: 2,
    cost: 900_000,
    requires: ['vdsl'],
    effects: [{ kind: 'homeTech', tech: 'cable' }],
  },
  {
    id: 'fiber',
    branch: 'fixed',
    tier: 3,
    cost: 2_500_000,
    requires: ['cable'],
    effects: [{ kind: 'homeTech', tech: 'fiber' }],
  },
  {
    id: 'dataCenter4',
    branch: 'fixed',
    tier: 1,
    cost: 500_000,
    requires: [],
    effects: [{ kind: 'dataCenterLevel', level: 4 }],
  },
  {
    id: 'dataCenter5',
    branch: 'fixed',
    tier: 2,
    cost: 1_500_000,
    requires: ['dataCenter4'],
    effects: [{ kind: 'dataCenterLevel', level: 5 }],
  },
  // Effizienz
  {
    id: 'cablePlough',
    branch: 'efficiency',
    tier: 1,
    cost: 250_000,
    requires: [],
    effects: [{ kind: 'cableCost', factor: 0.75 }],
  },
  {
    id: 'buildCrews',
    branch: 'efficiency',
    tier: 1,
    cost: 400_000,
    requires: [],
    effects: [{ kind: 'buildTime', factor: 0.75 }],
  },
  {
    id: 'greenPower',
    branch: 'efficiency',
    tier: 2,
    cost: 600_000,
    requires: ['buildCrews'],
    effects: [{ kind: 'maintenance', factor: 0.85 }],
  },
  // Satellit (ab Europa)
  {
    id: 'rocket',
    branch: 'satellite',
    tier: 1,
    cost: 5_000_000,
    requires: [],
    effects: [{ kind: 'satellite', model: 'sat1' }],
    minPhase: 'europa',
  },
  {
    id: 'satellite2',
    branch: 'satellite',
    tier: 2,
    cost: 12_000_000,
    requires: ['rocket'],
    effects: [{ kind: 'satellite', model: 'sat2' }],
    minPhase: 'europa',
  },
  // Automatik: Upgrade-Automatik ab Europa, Auslandsausbau ab Welt (Europa fertig)
  {
    id: 'autoUpgrade',
    branch: 'automation',
    tier: 1,
    cost: 2_000_000,
    requires: [],
    effects: [{ kind: 'feature', feature: 'autoUpgrade' }],
    minPhase: 'europa',
  },
  {
    id: 'autoAbroad',
    branch: 'automation',
    tier: 2,
    cost: 4_000_000,
    requires: ['autoUpgrade'],
    effects: [{ kind: 'feature', feature: 'autoAbroad' }],
    minPhase: ABROAD.unlockPhase,
  },
]

export const RESEARCH_BY_ID: Readonly<Record<string, ResearchSpec>> = Object.fromEntries(
  RESEARCH.map((r) => [r.id, r]),
)

export const RESEARCH_SETTINGS = {
  /** Wählbare Monatsbudgets der Forschungsabteilung */
  budgets: [0, 25_000, 50_000, 100_000, 200_000, 400_000],
  startBudget: 50_000,
  /** Max. Projekte in der Warteschlange */
  maxQueue: 6,
} as const

/** Ohne Forschung verfügbar */
export const BASE_TECH = {
  mastGenerations: ['2G'] as MastGeneration[],
  homeTechs: ['dsl'] as HomeTech[],
  maxDataCenterLevel: 3,
}
