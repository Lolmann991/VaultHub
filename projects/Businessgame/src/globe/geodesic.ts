import { Vector3 } from 'three'
import { latLonToVector3 } from './coords'

const EARTH_RADIUS_KM = 6371
const D2R = Math.PI / 180
const R2D = 180 / Math.PI

/** Zielpunkt bei gegebener Richtung (Grad, 0 = Nord) und Entfernung in km. */
export function destination(
  lat: number,
  lon: number,
  bearingDeg: number,
  km: number,
): { lat: number; lon: number } {
  const d = km / EARTH_RADIUS_KM
  const b = bearingDeg * D2R
  const φ1 = lat * D2R
  const λ1 = lon * D2R
  const φ2 = Math.asin(Math.sin(φ1) * Math.cos(d) + Math.cos(φ1) * Math.sin(d) * Math.cos(b))
  const λ2 =
    λ1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(φ1), Math.cos(d) - Math.sin(φ1) * Math.sin(φ2))
  return { lat: φ2 * R2D, lon: λ2 * R2D }
}

/** Kreis auf der Kugel (z. B. Funkbereich) als Punktliste. */
export function circleRing(
  lat: number,
  lon: number,
  km: number,
  segments: number,
  radius: number,
): Vector3[] {
  const pts: Vector3[] = []
  for (let i = 0; i <= segments; i++) {
    const p = destination(lat, lon, (360 * i) / segments, km)
    pts.push(latLonToVector3(p.lat, p.lon, radius))
  }
  return pts
}

/** Großkreis-Verbindung zweier Punkte, leicht über der Oberfläche. */
export function greatCircle(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number },
  segments: number,
  radius: number,
): Vector3[] {
  const va = latLonToVector3(a.lat, a.lon, 1)
  const vb = latLonToVector3(b.lat, b.lon, 1)
  const pts: Vector3[] = []
  for (let i = 0; i <= segments; i++) {
    pts.push(
      new Vector3()
        .copy(va)
        .lerp(vb, i / segments)
        .normalize()
        .multiplyScalar(radius),
    )
  }
  return pts
}
