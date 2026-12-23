import { CITY_AREA, MASTS } from '../data/network'
import type { City } from '../geo'
import type { Mast } from './types'

const KM_PER_DEG_LAT = 111.32
/** Stichprobenpunkte pro Stadtfläche (Sonnenblumen-Muster, gleichmäßig verteilt) */
const SAMPLES = 61

export function cityRadiusKm(population: number): number {
  return Math.min(CITY_AREA.maxKm, Math.max(CITY_AREA.minKm, CITY_AREA.radiusFactor * Math.sqrt(population)))
}

/** Lokale Ebene um einen Bezugspunkt: Versatz in km (x = Ost, y = Nord). */
export function offsetKm(
  origin: { lat: number; lon: number },
  p: { lat: number; lon: number },
): [number, number] {
  const kmPerDegLon = KM_PER_DEG_LAT * Math.cos((origin.lat * Math.PI) / 180)
  return [(p.lon - origin.lon) * kmPerDegLon, (p.lat - origin.lat) * KM_PER_DEG_LAT]
}

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))
/** Einheitskreis-Stichproben, flächengleich verteilt */
const UNIT_SAMPLES: [number, number][] = Array.from({ length: SAMPLES }, (_, i) => {
  const r = Math.sqrt((i + 0.5) / SAMPLES)
  const a = i * GOLDEN_ANGLE
  return [r * Math.cos(a), r * Math.sin(a)]
})

export interface CityCoverage {
  /** Anteil der Stadtfläche (= Einwohner) im Funkbereich mindestens eines Masts */
  fraction: number
  /** Je Mast-ID: Anteil der Stadt, den dieser Mast abdeckt */
  perMast: Map<number, number>
}

/**
 * Zwischenspeicher je Stadt: Das Ergebnis hängt nur von der Stadt und den Masten in Reichweite ab. Beim täglichen
 * Neuberechnen ändern sich meist nur wenige Städte, alle anderen kommen aus dem Speicher (gleiches Ergebnis).
 */
const coverCache = new Map<number, { key: string; result: CityCoverage }>()
const MAX_CACHED_CITIES = 100_000

/** Berechnet, welcher Anteil einer Stadt von den gegebenen Masten versorgt wird. */
export function coverCity(city: City, masts: readonly Mast[]): CityCoverage {
  return coverCityWith(city, masts, false)
}

/** Wie `coverCity()`, aber mit Zwischenspeicher je Stadt (für `recomputeNetwork()`). */
export function cachedCoverCity(city: City, masts: readonly Mast[]): CityCoverage {
  return coverCityWith(city, masts, true)
}

function coverCityWith(city: City, masts: readonly Mast[], useCache: boolean): CityCoverage {
  const radius = cityRadiusKm(city.population)
  // Masten in Reichweite; dazu ein Zahlen-Fingerabdruck (IDs, Lage, Generation) für den Zwischenspeicher
  const near: { m: Mast; x: number; y: number; r: number }[] = []
  let h1 = 0x811c9dc5
  let h2 = 0
  for (const m of masts) {
    const r = MASTS[m.generation].radiusKm
    const [x, y] = offsetKm(city, m)
    const reach = radius + r
    if (x * x + y * y > reach * reach) continue
    near.push({ m, x, y, r })
    h1 = Math.imul(h1 ^ m.id, 16777619)
    h2 = (h2 + Math.imul(m.id + 1, Math.round(x * 1000) * 31 + Math.round(y * 1000) * 7 + r)) | 0
  }
  if (near.length === 0) return { fraction: 0, perMast: new Map() }
  const key = `${near.length}:${h1}:${h2}:${city.lat}:${city.lon}:${city.population}`
  if (useCache) {
    const cached = coverCache.get(city.id)
    if (cached && cached.key === key) return cached.result
  }

  // Masten am gleichen Ort mit gleicher Reichweite decken dieselben Punkte ab: nur einmal rechnen
  const groups = new Map<string, { x: number; y: number; r2: number; ids: number[] }>()
  for (const { m, x, y, r } of near) {
    const g = `${x},${y},${r}`
    const group = groups.get(g)
    if (group) group.ids.push(m.id)
    else groups.set(g, { x, y, r2: r * r, ids: [m.id] })
  }
  const list = [...groups.values()]
  const hits = new Array<number>(list.length).fill(0)
  let covered = 0
  for (const [ux, uy] of UNIT_SAMPLES) {
    const sx = ux * radius
    const sy = uy * radius
    let any = false
    for (let i = 0; i < list.length; i++) {
      const g = list[i]!
      if ((sx - g.x) ** 2 + (sy - g.y) ** 2 <= g.r2) {
        any = true
        hits[i]!++
      }
    }
    if (any) covered++
  }
  const perMast = new Map<number, number>()
  list.forEach((g, i) => {
    if (hits[i]! > 0) for (const id of g.ids) perMast.set(id, hits[i]! / SAMPLES)
  })
  const result = { fraction: covered / SAMPLES, perMast }
  if (useCache) {
    if (coverCache.size >= MAX_CACHED_CITIES) coverCache.clear()
    coverCache.set(city.id, { key, result })
  }
  return result
}

/** Größte Reichweite Stadtrand ↔ Mast in km (größter Stadtradius + größter Funkradius) */
const MAX_REACH_KM = CITY_AREA.maxKm + Math.max(...Object.values(MASTS).map((m) => m.radiusKm))

/** Feldgröße des Mast-Rasters in Grad (klein genug, dass eine Stadt nur wenige Felder prüft) */
const GRID_DEG = 0.25

/**
 * Masten nach Feldern von 0,25° sortiert, damit bei zehntausenden Städten nicht jede Stadt alle Masten prüft.
 * `near(city)` liefert alle Masten, die die Stadt erreichen könnten (Obermenge).
 */
export function mastGrid(masts: readonly Mast[]): { near: (city: { lat: number; lon: number }) => Mast[] } {
  const cells = new Map<number, Mast[]>()
  const cellKey = (a: number, o: number) => a * 4096 + o
  for (const m of masts) {
    const key = cellKey(Math.floor(m.lat / GRID_DEG), Math.floor(m.lon / GRID_DEG))
    const list = cells.get(key)
    if (list) list.push(m)
    else cells.set(key, [m])
  }
  return {
    near(city) {
      if (masts.length === 0) return []
      const lat = Math.floor(city.lat / GRID_DEG)
      const lon = Math.floor(city.lon / GRID_DEG)
      const cos = Math.max(0.02, Math.cos((city.lat * Math.PI) / 180))
      const dLat = Math.ceil(MAX_REACH_KM / (KM_PER_DEG_LAT * GRID_DEG))
      const dLon = Math.min(
        Math.ceil(180 / GRID_DEG),
        Math.ceil(MAX_REACH_KM / (KM_PER_DEG_LAT * cos * GRID_DEG)),
      )
      const out: Mast[] = []
      for (let a = lat - dLat; a <= lat + dLat; a++) {
        for (let o = lon - dLon; o <= lon + dLon; o++) {
          const list = cells.get(cellKey(a, o))
          if (list) for (const m of list) out.push(m)
        }
      }
      return out
    },
  }
}
