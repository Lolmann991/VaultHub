import type { HomeTech } from '../game/data/home'
import { create } from 'zustand'
import type { MastGeneration } from '../game/data/network'
import type { RegionPhase } from '../game/data/regions'
import type { SatelliteModel } from '../game/data/satellites'
import type { AreaSettings } from '../game/network/areaBuild'
import type { EntityKind, EntityRef } from '../game/network/types'

export type Selection =
  | { kind: 'city'; id: number }
  | { kind: 'state'; id: string }
  | { kind: 'country'; id: string }
  | { kind: EntityKind; id: number }
  | { kind: 'cable'; id: number }
  | null

/** Tablet-Apps (siehe konzept/02-spielfunktionen.md, Abschnitt 11). */
export const APP_IDS = [
  'network',
  'tariffs',
  'finance',
  'customers',
  'marketing',
  'research',
  'partners',
  'abroad',
  'messages',
  'saves',
] as const
export type AppId = (typeof APP_IDS)[number]

/** Papier-Dokument, das gerade auf dem „Schreibtisch“ liegt. */
export type PaperDocument =
  /** welcome: Begrüßung mit neuem Spiel / Weiterspielen; returnable = es läuft schon ein Spiel (Abbrechen möglich) */
  | { kind: 'welcome'; returnable?: boolean }
  | { kind: 'report'; index: number }
  | { kind: 'gameOver' }
  /** Kreditvertrag zum Unterschreiben (Angebot) */
  | { kind: 'loanOffer'; amount: number; termMonths: number }
  /** Unterschriebener Kreditvertrag */
  | { kind: 'loan'; id: number }
  /** Förderbescheid */
  | { kind: 'grant'; id: number }
  /** Urkunde: neue Region freigeschaltet */
  | { kind: 'region'; phase: RegionPhase }
  /** Partnervertrag (zum Unterschreiben oder laufend) */
  | { kind: 'partner'; id: string }
  /** Frequenzauktion: Gebot abgeben */
  | { kind: 'auction' }
  /** Schreiben zu einem Ereignis */
  | { kind: 'event'; id: number }
  /** Vertrag für den Auslandsausbau eines Landes (Angebot oder laufend) */
  | { kind: 'abroad'; iso: string; homeTech?: HomeTech }
  /** Beteiligungsvertrag eines Investors (zum Unterschreiben oder abgeschlossen) */
  | { kind: 'investor'; id: string }
  /** Börsengang: Angebot der Banken mit wählbarem Anteil */
  | { kind: 'ipo' }
  /** Siegesurkunde mit Spielstatistik */
  | { kind: 'victory' }
  | null

/** Aktives Bauwerkzeug. Beim Kabel merkt es sich den ersten angeklickten Anschluss. */
export type Tool =
  | { kind: 'mast'; generation: MastGeneration }
  | { kind: 'node' }
  | { kind: 'dataCenter' }
  | { kind: 'cable'; from?: EntityRef }
  | { kind: 'satellite'; model: SatelliteModel }
  /** Flächenbau: alles im Kreis um den Mauszeiger auf einmal */
  | { kind: 'area'; settings: AreaSettings }
  | null

/** Globus-Ansicht (konzept/02-spielfunktionen.md, Abschnitt 11) */
export const MAP_VIEWS = ['coverage', 'internet', 'satisfaction', 'load'] as const
export type MapView = (typeof MAP_VIEWS)[number]

/** Sparte in Tarif- und Kunden-App */
export type Segment = 'mobile' | 'home'

export interface Toast {
  id: number
  kind: 'info' | 'error' | 'success'
  text: string
}

interface UiStore {
  selection: Selection
  select: (selection: Selection) => void
  openApp: AppId | null
  setOpenApp: (app: AppId | null) => void
  toggleApp: (app: AppId) => void
  document: PaperDocument
  showDocument: (doc: PaperDocument) => void
  /** Höchste gelesene Nachrichten-ID, für das Badge an der Nachrichten-App */
  lastReadMessageId: number
  markMessagesRead: (id: number) => void
  tool: Tool
  setTool: (tool: Tool) => void
  toast: Toast | null
  showToast: (kind: Toast['kind'], text: string) => void
  mapView: MapView
  setMapView: (view: MapView) => void
  segment: Segment
  setSegment: (segment: Segment) => void
}

let toastId = 0
let toastTimer: ReturnType<typeof setTimeout> | undefined

export const useUiStore = create<UiStore>()((set) => ({
  selection: null,
  select: (selection) => set({ selection }),
  openApp: null,
  setOpenApp: (openApp) => set({ openApp }),
  toggleApp: (app) => set((s) => ({ openApp: s.openApp === app ? null : app })),
  document: { kind: 'welcome' },
  showDocument: (document) => set({ document }),
  lastReadMessageId: 0,
  markMessagesRead: (id) => set((s) => ({ lastReadMessageId: Math.max(s.lastReadMessageId, id) })),
  tool: null,
  setTool: (tool) => set({ tool }),
  toast: null,
  showToast: (kind, text) => {
    clearTimeout(toastTimer)
    set({ toast: { id: ++toastId, kind, text } })
    toastTimer = setTimeout(() => set({ toast: null }), 3500)
  },
  mapView: 'coverage',
  setMapView: (mapView) => set({ mapView }),
  segment: 'mobile',
  setSegment: (segment) => set({ segment }),
}))
