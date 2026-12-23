/** Spielende (konzept/02-spielfunktionen.md, Abschnitt 10). Startwerte fürs Balancing. */
export const VICTORY = {
  /** Anteil der Weltbevölkerung (spielbare Städte) mit Mobilfunk und Heiminternet */
  supplyShare: 0.9,
  /** Anteil der Erdoberfläche in der Ausleuchtzone von Satelliten („jeder Fleck“, auch Ozeane) */
  surfaceShare: 0.95,
} as const
