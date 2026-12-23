import type { Feature, FeatureCollection, MultiLineString, MultiPolygon, Polygon } from 'geojson'
import { feature, mesh } from 'topojson-client'
import type { GeometryCollection, Topology } from 'topojson-specification'
import type { RegionPhase } from '../game/data/regions'
import type { City } from '../game/geo'

export interface CountryProps {
  id: string
  name: string
  continent: string
  iso2: string
  population: number
}

export interface StateProps {
  id: string
  name: string
}

export type CountryFeature = Feature<Polygon | MultiPolygon, CountryProps>
export type StateFeature = Feature<Polygon | MultiPolygon, StateProps>

export interface GeoData {
  countries: CountryFeature[]
  /** Grenzen zwischen Ländern */
  countryBorders: MultiLineString
  /** Küstenlinien (Außengrenzen von Ländern) */
  coastlines: MultiLineString
  states: StateFeature[]
  stateBorders: MultiLineString
  cities: City[]
}

async function fetchJson<T>(file: string): Promise<T> {
  const res = await fetch(`${import.meta.env.BASE_URL}geo/${file}`)
  if (!res.ok) throw new Error(`Geodaten ${file} konnten nicht geladen werden (${res.status})`)
  return (await res.json()) as T
}

/** Lädt alle Geodaten aus public/geo/ (erzeugt mit `npm run geo`). */
export async function loadGeoData(): Promise<GeoData> {
  const [world, de, cities] = await Promise.all([
    fetchJson<Topology<{ countries: GeometryCollection<CountryProps> }>>('world.json'),
    fetchJson<Topology<{ states: GeometryCollection<StateProps> }>>('de-states.json'),
    fetchJson<City[]>('cities-de.json'),
  ])

  const countries = (
    feature(world, world.objects.countries) as FeatureCollection<Polygon | MultiPolygon, CountryProps>
  ).features
  const states = (feature(de, de.objects.states) as FeatureCollection<Polygon | MultiPolygon, StateProps>)
    .features

  return {
    countries,
    countryBorders: mesh(world, world.objects.countries, (a, b) => a !== b),
    coastlines: mesh(world, world.objects.countries, (a, b) => a === b),
    states,
    stateBorders: mesh(de, de.objects.states, (a, b) => a !== b),
    cities,
  }
}

/** Städte-Dateien, die mit einer Phase dazukommen (Deutschland ist immer geladen). */
export const REGION_CITY_FILES: Partial<Record<RegionPhase, string>> = {
  europa: 'cities-eu.json',
  welt: 'cities-world.json',
}

/** Kompakte Zeile der Länder-Städtedateien: [id, Name, Ländercode, lat, lon, Einwohner] */
type CityRow = [number, string, string, number, number, number]

/** Lädt die Städte, die mit einer Phase spielbar werden. */
export async function loadRegionCities(phase: RegionPhase): Promise<City[]> {
  const file = REGION_CITY_FILES[phase]
  if (!file) return []
  const rows = await fetchJson<CityRow[]>(file)
  return rows.map(([id, name, state, lat, lon, population]) => ({ id, name, state, lat, lon, population }))
}
