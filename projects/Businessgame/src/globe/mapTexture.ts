import { geoEquirectangular, geoGraticule10, geoPath, type GeoPermissibleObjects } from 'd3-geo'
import { isCityUnlocked, phaseIndex, type RegionPhase } from '../game/data/regions'
import type { GeoData } from './geoData'

/** Stilisierte Farbpalette des Planeten. */
export const MAP_COLORS = {
  ocean: '#24577f',
  graticule: 'rgba(255,255,255,0.07)',
  continent: {
    Europe: '#a9c49c',
    Asia: '#d4c79f',
    Africa: '#d6b88f',
    'North America': '#b7c99b',
    'South America': '#a7c6a0',
    Oceania: '#d3c29d',
    Antarctica: '#edf1f4',
    'Seven seas (open ocean)': '#c9d4c1',
  } as Record<string, string>,
  landFallback: '#c2c9b5',
  stateUnlocked: '#78c264',
  stateLocked: '#c4d0b9',
  countryUnlocked: '#8cc878',
  /** Auslandsausbau: Baustelle (noch offener Teil), fertiger Teil, angehalten */
  abroadStart: '#efc14e',
  abroadDone: '#2fb3a3',
  abroadPaused: '#b8b09a',
} as const

/** Stand des Auslandsausbaus je ISO-Code für die Einfärbung: Fortschritt 0–1, angehalten */
export type AbroadShading = Record<string, { progress: number; paused: boolean }>

/** Ausschnitt in Grad, für den eine Detail-Textur gezeichnet wird. */
export interface GeoBox {
  lonMin: number
  lonMax: number
  latMin: number
  latMax: number
}

/** Deutschland mit etwas Rand. */
export const GERMANY_BOX: GeoBox = { lonMin: 5.5, lonMax: 15.5, latMin: 47.0, latMax: 55.2 }

const D2R = Math.PI / 180
/** Streifenbreite für den Fortschritt des Auslandsausbaus (Pixel der Welt-Textur) */
const ABROAD_STRIPE_PX = 10

/** Erzeugt eine equirektangulare Projektion, die genau den Ausschnitt auf die Leinwand abbildet. */
function boxProjection(box: GeoBox, width: number) {
  const scale = width / ((box.lonMax - box.lonMin) * D2R)
  return geoEquirectangular()
    .scale(scale)
    .translate([-scale * box.lonMin * D2R, scale * box.latMax * D2R])
    .clipExtent([
      [0, 0],
      [width, Math.round(scale * (box.latMax - box.latMin) * D2R)],
    ])
}

/**
 * Welt-Textur: Ozean, Gradnetz, Länder nach Kontinent eingefärbt, freigeschaltete Länder (ab Europa) grün,
 * Länder im Auslandsausbau von Gelb (Baustelle) nach Türkis (fertig).
 */
export function drawWorldTexture(
  data: GeoData,
  phase: RegionPhase,
  abroad: AbroadShading = {},
  width = 4096,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = width / 2
  const ctx = canvas.getContext('2d')!
  const projection = boxProjection({ lonMin: -180, lonMax: 180, latMin: -90, latMax: 90 }, width)
  const path = geoPath(projection, ctx)

  ctx.fillStyle = MAP_COLORS.ocean
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  ctx.beginPath()
  path(geoGraticule10())
  ctx.strokeStyle = MAP_COLORS.graticule
  ctx.lineWidth = 1
  ctx.stroke()

  for (const country of data.countries) {
    ctx.beginPath()
    path(country as GeoPermissibleObjects)
    const unlocked =
      phaseIndex(phase) >= phaseIndex('europa') && isCityUnlocked({ state: country.properties.iso2 }, phase)
    const build = abroad[country.properties.iso2]
    ctx.fillStyle = build
      ? build.progress >= 1
        ? MAP_COLORS.abroadDone
        : build.paused
          ? MAP_COLORS.abroadPaused
          : MAP_COLORS.abroadStart
      : unlocked
        ? MAP_COLORS.countryUnlocked
        : (MAP_COLORS.continent[country.properties.continent] ?? MAP_COLORS.landFallback)
    ctx.fill()
    // Fortschritt als Streifen, die mit dem Ausbau breiter werden (bis die Fläche ganz türkis ist)
    if (build && build.progress > 0 && build.progress < 1) {
      const [[x0, y0], [x1, y1]] = path.bounds(country as GeoPermissibleObjects)
      ctx.save()
      ctx.clip()
      ctx.fillStyle = MAP_COLORS.abroadDone
      for (let x = Math.floor(x0); x < x1; x += ABROAD_STRIPE_PX)
        ctx.fillRect(x, y0, ABROAD_STRIPE_PX * build.progress, y1 - y0)
      ctx.restore()
    }
  }
  return canvas
}

/** Detail-Textur für Deutschland: Bundesländer, freigeschaltete hervorgehoben. Rest transparent. */
export function drawGermanyTexture(
  data: GeoData,
  phase: RegionPhase,
  box: GeoBox = GERMANY_BOX,
  width = 2048,
): HTMLCanvasElement {
  const projection = boxProjection(box, width)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = Math.round((width * (box.latMax - box.latMin)) / (box.lonMax - box.lonMin))
  const ctx = canvas.getContext('2d')!
  const path = geoPath(projection, ctx)

  for (const state of data.states) {
    ctx.beginPath()
    path(state as GeoPermissibleObjects)
    ctx.fillStyle = isCityUnlocked({ state: state.properties.id }, phase)
      ? MAP_COLORS.stateUnlocked
      : MAP_COLORS.stateLocked
    ctx.fill()
  }
  return canvas
}
