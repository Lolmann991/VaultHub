import type { MultiLineString, MultiPolygon, Polygon, Position } from 'geojson'
import { latLonToVector3 } from './coords'

/** Maximaler Abstand in Grad zwischen zwei Punkten, bevor ein Segment unterteilt wird (folgt der Krümmung). */
const MAX_STEP_DEG = 1

function pushSegment(out: number[], a: Position, b: Position, radius: number) {
  const [lonA = 0, latA = 0] = a
  const [lonB = 0, latB = 0] = b
  // Sprung über die Datumsgrenze nicht verbinden
  if (Math.abs(lonB - lonA) > 180) return
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(lonB - lonA), Math.abs(latB - latA)) / MAX_STEP_DEG))
  let prev = latLonToVector3(latA, lonA, radius)
  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    const next = latLonToVector3(latA + (latB - latA) * t, lonA + (lonB - lonA) * t, radius)
    out.push(prev.x, prev.y, prev.z, next.x, next.y, next.z)
    prev = next
  }
}

/** Linienzüge → Float32Array mit Segment-Paaren (für THREE.LineSegments bzw. drei <Line segments>). */
export function linesToSegments(lines: Position[][], radius: number): Float32Array {
  const out: number[] = []
  for (const line of lines) {
    for (let i = 1; i < line.length; i++) pushSegment(out, line[i - 1]!, line[i]!, radius)
  }
  return new Float32Array(out)
}

export function multiLineToSegments(geom: MultiLineString, radius: number): Float32Array {
  return linesToSegments(geom.coordinates, radius)
}

/** Umriss eines (Multi-)Polygons als Segment-Paare. */
export function polygonOutlineSegments(geom: Polygon | MultiPolygon, radius: number): Float32Array {
  const rings = geom.type === 'Polygon' ? geom.coordinates : geom.coordinates.flat()
  return linesToSegments(rings, radius)
}
