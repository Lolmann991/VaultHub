import { create } from 'zustand'
import { phaseIndex, REGION_PHASES, type RegionPhase } from '../game/data/regions'
import type { GeoData } from '../globe/geoData'
import { loadGeoData, loadRegionCities, REGION_CITY_FILES } from '../globe/geoData'
import { useGameStore } from './gameStore'

interface GeoStore {
  data: GeoData | null
  error: string | null
  /** Bis zu dieser Phase sind die Städte geladen */
  loadedPhase: RegionPhase
  /** Phase, deren Städte gerade nachgeladen werden */
  loading: RegionPhase | null
  load: () => void
  /** Städte bis zur angegebenen Phase nachladen (Europa, Welt) */
  ensurePhase: (phase: RegionPhase) => void
}

export const useGeoStore = create<GeoStore>()((set, get) => ({
  data: null,
  error: null,
  loadedPhase: 'deutschland',
  loading: null,
  load: () => {
    if (get().data) return
    loadGeoData()
      .then((data) => {
        set({ data, error: null })
        useGameStore.getState().setWorld({ cities: data.cities, loadedPhase: 'deutschland' })
        get().ensurePhase(useGameStore.getState().game.regions.phase)
      })
      .catch((e: unknown) => set({ error: e instanceof Error ? e.message : String(e) }))
  },
  ensurePhase: (phase) => {
    const { data, loadedPhase, loading } = get()
    if (!data || loading || phaseIndex(phase) <= phaseIndex(loadedPhase)) return
    const next = REGION_PHASES[phaseIndex(loadedPhase) + 1]!
    if (!REGION_CITY_FILES[next]) {
      set({ loadedPhase: next })
      get().ensurePhase(phase)
      return
    }
    set({ loading: next })
    loadRegionCities(next)
      .then((cities) => {
        const current = get().data
        if (!current) return
        const merged = { ...current, cities: [...current.cities, ...cities] }
        set({ data: merged, loadedPhase: next, loading: null })
        useGameStore.getState().setWorld({ cities: merged.cities, loadedPhase: next })
        get().ensurePhase(useGameStore.getState().game.regions.phase)
      })
      .catch((e: unknown) => set({ loading: null, error: e instanceof Error ? e.message : String(e) }))
  },
}))

// Neue Phase freigeschaltet oder Spielstand geladen: fehlende Städte nachladen
useGameStore.subscribe((s, prev) => {
  if (s.game.regions.phase !== prev.game.regions.phase)
    useGeoStore.getState().ensurePhase(s.game.regions.phase)
})
