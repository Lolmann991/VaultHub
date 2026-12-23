import type { Camera } from 'three'

/**
 * Gemeinsamer, veränderlicher Zustand zwischen der 3D-Szene und DOM-Overlays (z. B. Beschriftungen).
 * Bewusst kein React-State: wird in jedem Frame aktualisiert, ohne neu zu rendern.
 */
export const globeView: {
  camera: Camera | null
  width: number
  height: number
  /** Abstand der Kamera zum Kugelmittelpunkt (Kugelradius = 1) */
  distance: number
  /** Gewünschtes Kameraziel; die Szene fliegt dorthin und setzt es danach auf null. */
  flyTo: { lat: number; lon: number; distance: number } | null
} = {
  camera: null,
  width: 1,
  height: 1,
  distance: 3,
  flyTo: null,
}

/** Detailstufen nach Kameraabstand (siehe Technik-Konzept, Abschnitt 2.1). */
export const LOD = {
  /** Ab hier Kontinent-Beschriftungen */
  continents: 2.3,
  /** Unterhalb: Länder-Beschriftungen */
  countries: 2.6,
  /** Unterhalb: Bundesländer-Grenzen und -Namen */
  states: 1.9,
  /** Unterhalb: Städte */
  cities: 1.7,
} as const
