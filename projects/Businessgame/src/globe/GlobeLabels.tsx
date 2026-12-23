import { useEffect, useMemo, useRef } from 'react'
import { geoCentroid, type GeoPermissibleObjects } from 'd3-geo'
import { useTranslation } from 'react-i18next'
import { Vector3 } from 'three'
import { HOME_COUNTRY, isCityUnlocked } from '../game/data/regions'
import { countryOf } from '../game/market'
import { useGameStore } from '../store/gameStore'
import { latLonToVector3 } from './coords'
import type { GeoData } from './geoData'
import { globeView, LOD } from './globeView'

type LabelKind = 'continent' | 'country' | 'state' | 'city'

/** Ausländische Städte erst ab dieser Größe beschriften (sonst zehntausende DOM-Elemente) */
const FOREIGN_LABEL_MIN_POPULATION = 100_000

interface LabelDef {
  key: string
  kind: LabelKind
  text: string
  pos: Vector3
  /** Für Schwellwerte (Einwohner) */
  population: number
  /** Gehört zur freigeschalteten Region */
  active: boolean
}

/** Schwerpunkte der Kontinente für die Beschriftung aus großer Entfernung. */
const CONTINENT_POSITIONS: [key: string, lat: number, lon: number][] = [
  ['europe', 52, 15],
  ['asia', 45, 90],
  ['africa', 5, 20],
  ['northAmerica', 45, -100],
  ['southAmerica', -15, -60],
  ['oceania', -25, 135],
  ['antarctica', -80, 0],
]

/** Ist die Beschriftung bei diesem Kameraabstand sichtbar? */
function visibleAt(l: LabelDef, d: number): boolean {
  switch (l.kind) {
    case 'continent':
      return d >= LOD.continents
    case 'country':
      if (d >= LOD.countries || d < 1.2) return false
      return l.population >= (d > 2.0 ? 40e6 : d > 1.6 ? 8e6 : 1e6)
    case 'state':
      return d < 1.6 && d >= 1.06
    case 'city':
      if (d >= LOD.cities) return false
      return l.population >= (d > 1.45 ? 200e3 : d > 1.25 ? 80e3 : d > 1.12 ? 30e3 : d > 1.07 ? 15e3 : 0)
  }
}

const CLASS: Record<LabelKind, string> = {
  continent: 'text-[15px] font-semibold uppercase tracking-[0.35em] text-white/80',
  country: 'text-[11px] font-medium uppercase tracking-[0.2em] text-white/75',
  state: 'text-[12px] italic text-slate-900/55',
  city: 'text-[11px] font-medium text-white',
}

/** Grobe Breite in Pixeln für die Überlappungsprüfung. */
function approxWidth(l: LabelDef): number {
  const perChar = l.kind === 'continent' ? 13 : l.kind === 'country' ? 9 : 6.5
  return l.text.length * perChar + 10
}

/**
 * Beschriftungen als DOM-Elemente über dem Canvas. Werden in jedem Frame projiziert, ausgeblendet wenn sie
 * hinter dem Planeten liegen, sich überlappen oder nicht zur Zoomstufe passen.
 */
export function GlobeLabels({ data }: { data: GeoData }) {
  const { t } = useTranslation()
  const phase = useGameStore((s) => s.game.regions.phase)

  const labels = useMemo<LabelDef[]>(() => {
    const out: LabelDef[] = []
    for (const [key, lat, lon] of CONTINENT_POSITIONS) {
      out.push({
        key: `continent-${key}`,
        kind: 'continent',
        text: t(`continent.${key}`),
        pos: latLonToVector3(lat, lon),
        population: 0,
        active: false,
      })
    }
    const countries = [...data.countries].sort((a, b) => b.properties.population - a.properties.population)
    for (const c of countries) {
      const [lon, lat] = geoCentroid(c as GeoPermissibleObjects)
      out.push({
        key: `country-${c.properties.id}`,
        kind: 'country',
        text: c.properties.name,
        pos: latLonToVector3(lat, lon),
        population: c.properties.population,
        active: false,
      })
    }
    for (const s of data.states) {
      const [lon, lat] = geoCentroid(s as GeoPermissibleObjects)
      out.push({
        key: `state-${s.properties.id}`,
        kind: 'state',
        text: s.properties.name,
        pos: latLonToVector3(lat, lon),
        population: 0,
        active: isCityUnlocked({ state: s.properties.id }, phase),
      })
    }
    // Freigeschaltete Städte zuerst, dann nach Größe. Im Ausland nur größere Städte beschriften (DOM-Menge)
    const unlocked = (c: (typeof data.cities)[number]) => isCityUnlocked(c, phase)
    const cities = data.cities
      .filter((c) => countryOf(c) === HOME_COUNTRY || c.population >= FOREIGN_LABEL_MIN_POPULATION)
      .sort((a, b) => Number(unlocked(b)) - Number(unlocked(a)) || b.population - a.population)
    for (const c of cities) {
      out.push({
        key: `city-${c.id}`,
        kind: 'city',
        text: c.name,
        pos: latLonToVector3(c.lat, c.lon),
        population: c.population,
        active: unlocked(c),
      })
    }
    return out
  }, [data, t, phase])

  const refs = useRef<(HTMLDivElement | null)[]>([])

  useEffect(() => {
    let frame = 0
    const v = new Vector3()
    const camDir = new Vector3()
    const shown = new Array<boolean>(labels.length).fill(false)

    const update = () => {
      frame = requestAnimationFrame(update)
      const camera = globeView.camera
      if (!camera) return
      const d = globeView.distance
      const { width, height } = globeView
      camDir.copy(camera.position)
      const placed: [number, number, number, number][] = []

      labels.forEach((l, i) => {
        const el = refs.current[i]
        if (!el) return
        let show = visibleAt(l, d) && l.pos.dot(camDir) > 1.01 // vor dem Horizont
        let x = 0
        let y = 0
        if (show) {
          v.copy(l.pos).project(camera)
          x = ((v.x + 1) / 2) * width
          y = ((1 - v.y) / 2) * height
          const w = approxWidth(l)
          const h = l.kind === 'continent' ? 22 : 16
          // Städte stehen rechts neben ihrem Punkt, alles andere zentriert
          const left = l.kind === 'city' ? x + 6 : x - w / 2
          const top = y - h / 2
          if (left < -w || left > width || top < -h || top > height) show = false
          else if (placed.some(([a, b, c, e]) => left < c && left + w > a && top < e && top + h > b))
            show = false
          else placed.push([left, top, left + w, top + h])
        }
        if (show) {
          el.style.transform =
            l.kind === 'city'
              ? `translate(${x + 6}px, ${y}px) translate(0, -50%)`
              : `translate(${x}px, ${y}px) translate(-50%, -50%)`
        }
        if (show !== shown[i]) {
          el.style.display = show ? 'block' : 'none'
          shown[i] = show
        }
      })
    }
    update()
    return () => cancelAnimationFrame(frame)
  }, [labels])

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {labels.map((l, i) => (
        <div
          key={l.key}
          ref={(el) => {
            refs.current[i] = el
          }}
          className={`absolute top-0 left-0 whitespace-nowrap ${CLASS[l.kind]} ${
            l.kind === 'city' && !l.active ? 'opacity-60' : ''
          } ${l.kind === 'state' && l.active ? 'font-bold text-slate-900/75' : ''}`}
          style={{
            display: 'none',
            textShadow: l.kind === 'state' ? 'none' : '0 1px 3px rgb(0 0 0 / 0.9)',
          }}
        >
          {l.text}
        </div>
      ))}
    </div>
  )
}
