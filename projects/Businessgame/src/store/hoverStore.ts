import { create } from 'zustand'

/** Position der Maus auf dem Planeten (für Bauvorschau). Getrennt, damit nur Vorschau-Komponenten neu rendern. */
export const useHoverStore = create<{ point: { lat: number; lon: number } | null }>()(() => ({ point: null }))
