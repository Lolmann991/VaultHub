import { geoContains, type GeoPermissibleObjects } from 'd3-geo'
import type { Selection } from '../store/uiStore'
import type { GeoData } from './geoData'

/** Was liegt an diesem Punkt? Bundesländer haben Vorrang vor Ländern. Ozean → null. */
export function pickRegion(data: GeoData, lat: number, lon: number): Selection {
  const point: [number, number] = [lon, lat]
  const state = data.states.find((s) => geoContains(s as GeoPermissibleObjects, point))
  if (state) return { kind: 'state', id: state.properties.id }
  const country = data.countries.find((c) => geoContains(c as GeoPermissibleObjects, point))
  if (country) return { kind: 'country', id: country.properties.id }
  return null
}
