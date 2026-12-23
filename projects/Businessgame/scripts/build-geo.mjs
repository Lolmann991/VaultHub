/**
 * Bereitet die Geodaten für das Spiel auf und schreibt sie nach public/geo/.
 *
 *   npm run geo
 *
 * Quellen:
 * - Natural Earth (Public Domain), über das offizielle GitHub-Repo nvkelso/natural-earth-vector
 * - GeoNames (CC BY 4.0), über das npm-Paket all-the-cities (cities1000)
 *
 * Die Rohdaten werden in scripts/.cache/ zwischengespeichert (nicht im Repo).
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import mapshaper from 'mapshaper'

const require = createRequire(import.meta.url)
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const cacheDir = join(root, 'scripts', '.cache')
const outDir = join(root, 'public', 'geo')
mkdirSync(cacheDir, { recursive: true })
mkdirSync(outDir, { recursive: true })

const NE_BASE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/'
/** Mindest-Einwohnerzahl für spielbare Städte. */
const MIN_CITY_POPULATION = 10_000
/** Preisindex = √(BIP pro Kopf / BIP pro Kopf Deutschland), begrenzt und auf 0,05 gerundet */
const PRICE_INDEX_MIN = 0.25
const PRICE_INDEX_MAX = 1.3

function download(file) {
  const target = join(cacheDir, file)
  if (!existsSync(target)) {
    console.log(`Lade ${file} …`)
    execFileSync('curl', ['-sSfL', '-o', target, NE_BASE + file], { stdio: 'inherit' })
  }
  return readFileSync(target, 'utf8')
}

async function toTopo(geojson, commands, layerName) {
  const out = await mapshaper.applyCommands(
    `-i in.json name=${layerName} ${commands} -o out.json format=topojson quantization=100000`,
    { 'in.json': geojson },
  )
  return out['out.json'].toString()
}

function write(name, content) {
  const file = join(outDir, name)
  writeFileSync(file, content)
  console.log(`✓ public/geo/${name} (${(statSync(file).size / 1024).toFixed(0)} KB)`)
}

// 1) Länder der Welt
const world = await toTopo(
  download('ne_50m_admin_0_countries.geojson'),
  [
    `-each 'id=ADM0_A3, name=NAME_DE || NAME, continent=CONTINENT, iso2=ISO_A2_EH, population=POP_EST'`,
    `-filter-fields id,name,continent,iso2,population`,
    `-simplify 25% keep-shapes`,
  ].join(' '),
  'countries',
)
write('world.json', world)

// 2) Bundesländer Deutschland
const admin1 = JSON.parse(download('ne_10m_admin_1_states_provinces.geojson'))
const deStates = {
  type: 'FeatureCollection',
  features: admin1.features.filter((f) => f.properties.iso_a2 === 'DE'),
}
const gnToIso = Object.fromEntries(
  deStates.features.map((f) => [f.properties.gn_a1_code, f.properties.iso_3166_2]),
)
write(
  'de-states.json',
  await toTopo(
    JSON.stringify(deStates),
    [
      `-each 'id=iso_3166_2, name=name_de || name'`,
      `-filter-fields id,name`,
      `-simplify 20% keep-shapes`,
    ].join(' '),
    'states',
  ),
)

// 3) Städte Deutschland ab MIN_CITY_POPULATION (GeoNames)
const cities = require('all-the-cities')
  .filter((c) => c.country === 'DE' && c.population >= MIN_CITY_POPULATION && c.featureCode !== 'PPLX')
  .map((c) => ({
    id: c.cityId,
    name: c.name.replace(/^(Gemeinde|Stadt|Flecken) /, ''),
    state: gnToIso[`DE.${c.adminCode}`] ?? null,
    lat: Math.round(c.loc.coordinates[1] * 10000) / 10000,
    lon: Math.round(c.loc.coordinates[0] * 10000) / 10000,
    population: c.population,
  }))
  .filter((c) => c.state)
  .sort((a, b) => b.population - a.population)
write('cities-de.json', JSON.stringify(cities))

const perState = Object.groupBy(cities, (c) => c.state)
console.log(
  'Städte je Bundesland:',
  Object.entries(perState)
    .map(([k, v]) => `${k}=${v.length}`)
    .join(' '),
)

// 4) Länderdaten fürs Spiel: Zone (Freischaltphase) und Preisindex (Kaufkraft) je ISO-Code
const countryProps = JSON.parse(download('ne_50m_admin_0_countries.geojson')).features.map(
  (f) => f.properties,
)
const perCapita = (p) => (p.GDP_MD * 1e6) / Math.max(1, p.POP_EST)
const dePerCapita = perCapita(countryProps.find((p) => p.ISO_A2_EH === 'DE'))
const countryData = {}
for (const p of countryProps) {
  const iso2 = p.ISO_A2_EH
  if (!/^[A-Z]{2}$/.test(iso2) || countryData[iso2]) continue
  const raw = Math.sqrt(perCapita(p) / dePerCapita)
  const priceIndex = Math.round(Math.min(PRICE_INDEX_MAX, Math.max(PRICE_INDEX_MIN, raw)) * 20) / 20
  const zone = iso2 === 'DE' ? 'de' : p.CONTINENT === 'Europe' ? 'eu' : 'world'
  countryData[iso2] = { zone, priceIndex: iso2 === 'DE' ? 1 : priceIndex }
}
const entries = Object.entries(countryData)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([k, v]) => `  ${k}: { zone: '${v.zone}', priceIndex: ${v.priceIndex} },`)
const generated = `/**
 * Automatisch erzeugt von scripts/build-geo.mjs (npm run geo) – nicht von Hand bearbeiten.
 * Quelle: Natural Earth (Kontinent, BIP, Einwohner). zone = ab welcher Spielphase das Land freigeschaltet ist,
 * priceIndex = Kaufkraft relativ zu Deutschland (skaliert den Marktwert der Tarife).
 */
export type CountryZone = 'de' | 'eu' | 'world'

export const COUNTRY_DATA: Record<string, { zone: CountryZone; priceIndex: number }> = {
${entries.join('\n')}
}
`
const genFile = join(root, 'src', 'game', 'data', 'countries.generated.ts')
writeFileSync(genFile, generated)
console.log(`✓ src/game/data/countries.generated.ts (${entries.length} Länder)`)

// 5) Städte außerhalb Deutschlands, je Freischaltphase eine Datei. Kompakt als Zeilen:
//    [id, name, Ländercode, lat, lon, Einwohner] (der Ländercode steht im Spiel im Feld „state“)
const foreign = require('all-the-cities')
  .filter((c) => c.country !== 'DE' && c.population >= MIN_CITY_POPULATION && c.featureCode !== 'PPLX')
  .sort((a, b) => b.population - a.population)
const row = (c) => [
  c.cityId,
  c.name,
  c.country,
  Math.round(c.loc.coordinates[1] * 10000) / 10000,
  Math.round(c.loc.coordinates[0] * 10000) / 10000,
  c.population,
]
const zoneOf = (iso2) => countryData[iso2]?.zone ?? 'world'
write('cities-eu.json', JSON.stringify(foreign.filter((c) => zoneOf(c.country) === 'eu').map(row)))
write('cities-world.json', JSON.stringify(foreign.filter((c) => zoneOf(c.country) === 'world').map(row)))
