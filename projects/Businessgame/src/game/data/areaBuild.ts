/**
 * Flächenbau: viele Städte in einem Kreis auf einmal ausbauen (Masten, Knoten, Rechenzentren, Heiminternet).
 * Alles Startwerte fürs Balancing.
 */
export const AREA_BUILD = {
  /** Wählbare Radien des Kreises um den Mauszeiger in km */
  radiiKm: [10, 25, 50, 100, 200] as const,
  /** Höchstens so viele Städte auf einmal (die größten zuerst) */
  maxCities: 600,
  /** Ein vorhandener Knoten mit freien Anschlüssen wird bis zu dieser Entfernung mitgenutzt */
  reuseNodeKm: 20,
  /** Knoten → Rechenzentrum höchstens so weit; sonst kommt ein neues Rechenzentrum dazu */
  maxDataCenterKm: 150,
  /**
   * Geschätzte Last eines Ortsnetzes: Anteil der angeschlossenen Haushalte, die Kunde werden.
   * Ein Mast zählt mit seiner vollen Kundenkapazität.
   */
  homeLoadShare: 0.4,
  /** Gewicht der Entfernung bei der Wahl des Rechenzentrums (Auslastung zählt 1) */
  distanceWeight: 0.3,
} as const
