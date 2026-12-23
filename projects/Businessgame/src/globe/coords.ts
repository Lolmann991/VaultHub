import { Vector3 } from 'three'

const D2R = Math.PI / 180
const R2D = 180 / Math.PI

/**
 * Längen-/Breitengrad → Punkt auf der Kugel.
 * Passt zu den UV-Koordinaten von THREE.SphereGeometry (u = 0 bei Länge −180°),
 * damit equirektangulare Texturen exakt auf den Koordinaten liegen.
 */
export function latLonToVector3(lat: number, lon: number, radius = 1, target = new Vector3()): Vector3 {
  const phi = (90 - lat) * D2R
  const theta = (lon + 180) * D2R
  return target.set(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta),
  )
}

/** Punkt im Raum → Längen-/Breitengrad (Umkehrung von latLonToVector3). */
export function vector3ToLatLon(v: Vector3): { lat: number; lon: number } {
  const r = v.length()
  const lat = 90 - Math.acos(Math.max(-1, Math.min(1, v.y / r))) * R2D
  let lon = Math.atan2(v.z, -v.x) * R2D - 180
  if (lon < -180) lon += 360
  return { lat, lon }
}
